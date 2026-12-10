Running a 35B Mixture-of-Experts model (`Qwen4-35B-A3B`) with a 20.27 GiB `Q8_0` Engram table and a 64K context window on a 32 GB laptop usually ends in swap thrashing, thermal throttling, or both. Stock engines force a bad trade. You either boil the integrated GPU for two minutes during long prefill, or you run on the NPU and accept slow token generation without speculative decoding.

I built [`krackan-qwen4`](https://github.com/edgseu/krackan-qwen4), a bare-metal hybrid inference engine in C and C++ for AMD Krackan Point APUs on Linux. It splits execution across every compute unit on the die: direct `amdxdna` XDNA 2 NPU prefill with Zen 5 `AVX512-BF16` glue, Radeon 860M Vulkan 1.4 Wave32 decode with inline `blk.40` multi-token prediction (MTP), and `io_uring` `O_DIRECT` streaming from NVMe for off-RAM tables.

Compared against stock `llama.cpp` Vulkan on the same Ryzen AI 7 350 laptop, `krackan-qwen4` delivers 1.84x to 1.97x faster 32K prefill while running 33 C cooler (50 to 53 C instead of 85 to 86 C). Speculative decode reaches 31 to 38 tok/s, a full 64K context fits inside 21.4 GiB of `VmRSS` with zero swap, and the server runs natively on Omarchy Linux.

## The hardware and why stock engines leave half the APU idle

An AMD Ryzen AI 7 350 ("Krackan Point") packs three distinct processors onto one unified-memory package:

- **CPU:** 4 Zen 5 + 4 Zen 5c cores (16 threads) with native `AVX-512` and `AVX512_BF16`.
- **Integrated GPU:** 8-CU Radeon 860M (`gfx1152`, RDNA 3.5, 3.0 GHz) running Mesa RADV 26.3.1 (Vulkan 1.4.363), with a 4 GiB `maxMemoryAllocationSize` per buffer.
- **NPU:** XDNA 2 ("NPU Krackan 1") with 8 columns by 4 AIE2P tiles, 4 MB MemTile, and 50 INT8 TOPS via the Linux `amdxdna` 0.10 kernel driver (firmware 1.1.2.64).
- **Memory and storage:** 32 GB unified LPDDR5X-8000 (30.48 GiB Linux-visible), paired with a LUKS Btrfs root NVMe (`nvme0n1`) and an unencrypted `ext4` secondary NVMe (`nvme1n1` at `/storage`).

Out of the box, Linux capped GTT at 22.48 GiB and `ulimit -l` at 8192 KiB. Raising `ttm.pages_limit` to `6553600` opened 25.00 GiB of GTT (25.50 GiB GPU-addressable with the 512 MiB VRAM carveout), and setting `memlock unlimited` let `amdxdna` pin 20+ GiB of shared weights.

Before writing engine code, I ran a Phase 0B baseline autopsy on both stock engines under `powerprofilesctl = performance`:

1. **Stock `llama.cpp` Vulkan (`a4e4ef8`, `UD-IQ4_XS` + inline `blk.40` MTP):** Strong decode at 27.38 tok/s raw and 31.78 to 33.65 tok/s with MTP, but iGPU prefill degraded from 377.47 tok/s (4K) to 324.53 tok/s (8.7K) and 295.52 tok/s (32K, 110.88 seconds). Under long prefill, the APU drew up to 52.9W and hit 85 to 86 C. Worse, `mmap` inflated OS page cache (`Cached`) by 20.3 to 23.2 GiB on top of 19.24 GiB `VmHWM`.
2. **Stock `FastFlowLM` NPU (`v1.0.16` HRX, `Q4NX`, 16K ctx):** Prefill ran cool at 52.0 C (33.3W average) and hit 423.48 tok/s at 8.7K despite CPU glue overhead. Decode, however, dropped to 15.30 to 16.57 tok/s because `blk.40` MTP was not supported. Startup packing took 21.4 seconds, `VmHWM` hit 23.20 GiB with 24.3 GiB of OS `Cached`, and the machine spilled +2.16 GiB into swap at 16K context.

Neither engine used the right accelerator for both phases, and both let Linux `mmap` page-cache bloat push a 32 GB machine over the cliff.

![Krackan Qwen4 hybrid inference architecture combining XDNA 2 NPU prefill, zero-copy DMA-BUF slabs, Radeon 860M Vulkan 1.4 decode, and io_uring O_DIRECT NVMe Engram streaming](./images/hybrid-architecture.svg)

## Killing the 21 GiB Engram tax with io_uring and O_DIRECT

`Qwen4-35B-A3B` (`qwen4exp`) is a 40-layer hybrid architecture arranged as 10 blocks of 3 Gated DeltaNet (GDN) layers followed by 1 QSA layer (`blk.3, 7, ..., 39`), with `D = 2048`, hyper-connections `hc = 4` (`HCD = 8192`), and 256 routed experts plus 1 shared expert (`8 + 1` active per token).

At `blk.1`, the model injects a per-layer token embedding (PLE) Engram table: `per_layer_token_embd.weight`. Its geometry is `160,003,584 x 128` stored in `Q8_0` (136 bytes per row starting at file offset 192), totaling 21,760,487,616 bytes (20.27 GiB). On a 32 GB laptop, mapping a 20.27 GiB random-access table via `mmap` is fatal. Every token touches 16 scattered rows across the file, polluting the Linux page cache until the kernel evicts active desktop memory into swap.

Instead of mapping the file, `src/engram_uring.c` reads the `Q8_0` Engram file in place from unencrypted NVMe using `liburing` with `O_DIRECT` (`RING_DEPTH = 256`):

```text "In-place O_DIRECT Engram addressing"
16 bigram/trigram head hashes (Zen 5 AVX-512)
  -> byte_offset = 192 + row_id * 136
  -> align down to 4096 B, read 4096 B or 8192 B via io_uring O_DIRECT
  -> check 64 MiB Hot-LRU first (0.79 us hit)
  -> launch async prefetch before blk.0 GPU compute, await at blk.1 PLE
```

Across 16,000 random lookups on `/storage`, `test_engram_uring` measured an average latency of 227.9 us (`p50 = 213.0 us`, `p95 = 311.0 us`, `p99 = 385.9 us`) with 2.99 MiB process `VmRSS` and 0.00 MiB OS page-cache growth. Hot-LRU hits return in 0.79 us. Because the async ring fires before `blk.0` begins on the GPU, the actual GPU stall waiting at `blk.1` drops to 0.01 to 0.094 ms.

I applied the same zero-cache rule to two other memory hogs:

- **Token embeddings (`embed_bf16.kq4`, 970 MiB):** Streamed on demand via `O_DIRECT` (one 4 KB page per token, 0 MiB RSS).
- **Weight slab loading:** Read with `pread` followed immediately by `POSIX_FADV_DONTNEED`, loading 20.82 GiB of model weights in 8 to 9 seconds with zero OS page-cache retention.

## One weight layout for two accelerators, and bypassing a broken runtime

Keeping two copies of a 21 GiB model in 32 GB RAM is impossible. Both the XDNA 2 NPU and the Radeon 860M iGPU had to read the exact same physical weight pages.

### Offline slab compilation

`tools/compile_krackan.cpp` packs AMD's native `model.q4nx` (`Q4_K` experts at 4.625 bpw, `Q8_0` dense projections and `lm_head`, 4736-byte physical tiles) together with cherry-picked `Q8_0` `blk.40` MTP weights (873 MiB) into 15 `.kq4` and `.kbin` slabs in 68.35 seconds:

- 10 routed expert slabs (`experts_blk00.kq4` through `experts_blk09.kq4`) at 1.734 GiB each
- `hot_dense_0.kq4` (1.056 GiB) and `hot_dense_1.kq4` (1.570 GiB)
- `mtp_blk40.kq4` (0.852 GiB) and `embed_bf16.kq4` (0.947 GiB)
- `meta.kbin` (12.2 MiB, parsed in 0.085 ms)

Every slab stays well below Mesa RADV's 4 GiB `maxMemoryAllocationSize` limit and verifies bit-exact (0.0 RMS error, 0 mismatches) against the source tensors.

### The runtime wall and the DMA-BUF bridge

Sharing those slabs between the NPU and iGPU hit two immediate software dead ends:

1. Arch Linux shipped `xrt 2.25` alongside `xrt-plugin-amdxdna 2.21`, causing an immediate ABI symbol mismatch at runtime.
2. Switching to the prebuilt `libhrx.so.0` from `ROCm/FastFlow-SDK` (`v0.1.0.dev202611100004`) revealed that `hrx_allocator_import_buffer` was an `UNIMPLEMENTED` stub.

The fix was to bypass both user-space runtimes and talk directly to the Linux kernel. Shared weight slabs are allocated as `AMDXDNA_BO_SHMEM` buffers via `/dev/accel/accel0`, exported as file descriptors through `DRM_IOCTL_PRIME_HANDLE_TO_FD`, and imported into Mesa RADV via `VK_EXT_external_memory_dma_buf`.

```text "Zero-copy NPU to iGPU slab handoff"
AMDXDNA_BO_SHMEM (NPU DMA-capable backing pages)
  -> DRM_IOCTL_PRIME_HANDLE_TO_FD (dma-buf fd)
  -> VK_EXT_external_memory_dma_buf (RADV Vulkan VkDeviceMemory)
  -> VK_KHR_buffer_device_address (64-bit GPU pointer)
```

In Gate 1.5 benchmarks, the Radeon 860M read those imported DMA-BUF slabs at 98.74 GB/s compared to 107.15 GB/s for native GTT allocations (92.1% parity, zero errors) with zero weight duplication. GPU-only state (KV cache, scratch activations, and `blk.40` MTP weights) stays in native GTT to capture the full 107.15 GB/s.

## Bare-metal Vulkan 1.4 decode and inline MTP

For token generation, `src/engine.cpp` drives the Radeon 860M through 23 hand-written GLSL compute shaders compiled with `glslc`. Every buffer uses `VK_KHR_buffer_device_address` (BDA) passed via push constants, eliminating descriptor sets and descriptor pool churn completely.

Because RADV on `gfx1152` lacks `VK_KHR_shader_bfloat16`, all shaders target `requiredSubgroupSize = 32` (Wave32) and unpack BF16 values manually with `uintBitsToFloat(u << 16)`. The `Q8_0` GEMV shaders also skip the 8.1% `q8_to_npu` zero-padding tail at bytes 4352 to 4735 of each physical tile, saving memory bandwidth on every projection.

Four targeted kernel optimizations drove decode from an initial prototype to production speed:

- **`moe_post.comp`:** Fusing post-MoE routing and accumulation cut latency from 5.61 ms down to 0.13 ms (a 43x speedup).
- **GPU Wave32 radix top-k (`qsa_topk.comp`):** Selecting top-k indices directly on the GPU in 0.047 ms at 32K context removed 10 to 11 CPU `std::nth_element` synchronization stalls per token.
- **In-place Row-SoA `blk.40` repack:** Reordering `Q8_0` MTP weights into Row-SoA layout improved effective bandwidth by roughly 2.6x.
- **Two-stage `lm_head`:** Running a coarse `Q2_1` scan across the 248,320-token vocabulary followed by an exact `Q8_0` rerank on the top 512 candidates avoided reading the full `Q8_0` `lm_head` every step.

On pure Vulkan decode, raw generation reached 26.42 to 26.83 tok/s (2.02x faster than the uncached host-visible fallback path at 13.07 tok/s). Enabling inline `blk.40` MTP (`n_max = 1`) lifted greedy decode to 36.35 tok/s (73.0% acceptance) with BF16 KV and 37.69 tok/s (79.2% acceptance) after moving to `Q8_0` KV. Adding lossless stochastic speculative sampling (`src/sampler.cpp`, `temp = 0.6`, `top_p = 0.95`, `top_k = 40`) delivered 32.37 tok/s at 62.5% acceptance, and decode held 29.34 tok/s even at the 64K context boundary.

## Direct amdxdna NPU prefill and the CPU glue surprise

Prefill runs directly on the XDNA 2 NPU without XRT or `libhrx`. `src/npu_xdna.cpp` parses AMD's `prefill_overlay.xclbin`, submits `CREATE_HWCTX` and `CONFIG_HWCTX` ioctls to `<drm/amdxdna_accel.h>`, patches `+0x80000000ULL` AIE2P shim DMA window offsets into the instruction stream, and executes `ERT_START_NPU` commands tracked by `DRM_IOCTL_SYNCOBJ_TIMELINE_WAIT`.

The biggest surprise of the project was where to run the non-GEMM glue between NPU matmuls (`hc = 4` mixing, Gated DeltaNet state updates, QSA attention, and PLE injection). My initial assumption was to dispatch glue shaders on the Radeon 860M. In practice, mid-layer NPU-to-GPU synchronization overhead crushed throughput.

Moving all prefill glue to Zen 5 CPU kernels (`src/prefill_npu.cpp`) using `AVX512_BF16` (`_mm512_dpbf16_ps`), L1-resident 16 KiB-striped head-major GDN updates, and non-temporal stores beat the Vulkan glue path by 5x to 30x with zero NPU-GPU handoff latency.

A chunk-size sweep at 4K context showed how well the AIE2P array scales once fed large batches:

- `chunk = 512`: 454.3 tok/s
- `chunk = 1024`: 557.3 tok/s
- `chunk = 2048`: 634.5 to 634.8 tok/s NPU (582.4 tok/s end-to-end)

At long context (`chunk = 2048`), the NPU processed 32,640 tokens in 55.94 seconds (583.44 tok/s NPU, 543.07 tok/s end-to-end), running 1.84x to 1.97x faster than `llama.cpp` Vulkan at 32K while keeping GPU silicon at 50 to 53 C with zero retries.

## Fitting 64K context, prefix caching, and Omarchy into 32 GB

With BF16 KV cache (1024 bytes per token) and `prefill_chunk = 2048`, a 32K prompt pushed `VmHWM` to 22.20 GiB and triggered a +433 MiB swap spike when desktop apps were open. Making 64K context rock-solid inside 30.48 GiB of usable RAM required three final cuts:

1. **Planar `Q8_0` KV cache:** Storing K/V as `int8[512] + f32[16]` dropped KV footprint from 1024 B/tok to 576 B/tok, fitting a full 64K context inside 21.33 GiB `VmRSS`.
2. **2-slot FP32 prefix checkpoint cache:** Each slot snapshots GDN, conv, indexer, and MTP recurrent state in roughly 63.1 MiB, cutting multi-turn TTFT to 325 to 577 ms (verified at `cos = 0.999172` on live append and `cos = 1.000000` on checkpoint hit).
3. **Production chunk tuning:** Dropping `prefill_chunk` from 2048 to 1536 and removing 25% BO slack lowered `VmHWM` to 21.85 GiB with a -15.3 MiB swap delta (zero swap), while still hitting 552.75 tok/s NPU and 515.94 tok/s end-to-end at 32.6K context.

![Memory budget breakdown comparing 21.35 GiB resident RAM inside 30.48 GiB total Linux RAM against 21.22 GiB off-RAM weights streamed via io_uring O_DIRECT](./images/memory-layout.svg)

To make the engine usable every day, I built a native BPE tokenizer (`libpcre2-8`, 83/83 exact token parity), an XML `<tool_call>` stream parser, and `kq4_server` exposing both OpenAI (`/v1/chat/completions`) and Anthropic (`/v1/messages`) SSE endpoints.

On Omarchy 4.6.0, local models normally launch inside Podman Quadlets, which block `/dev/accel/accel0`. Registering `kq4_server` as a native systemd user unit (`Type=notify`, `Slice=app-models.slice`, `LimitMEMLOCK=infinity`, with `powerprofilesctl` hooks) solved that cleanly. The live service starts in 10.0 seconds at 21.42 GiB `VmRSS` (21.47 GiB `VmHWM`), decodes at 29.20 tok/s on turn 1, and responds in 325.4 ms TTFT on turn 2 via prefix cache hit.

## Head-to-head: kq4_server vs stock llama.cpp and FastFlowLM

Every number below comes from verified measurements on the same Ryzen AI 7 350 laptop under `powerprofilesctl = performance`. Raw Phase 0B CSV and JSON logs are published in [`krackan-qwen4`](https://github.com/edgseu/krackan-qwen4).

| Metric | Stock `llama.cpp` Vulkan (`a4e4ef8`) | `FastFlowLM v1.0.16` HRX NPU | `kq4_server` Hybrid (`64K` `Q8_0` KV) |
| :--- | :--- | :--- | :--- |
| Prefill (`4K` / `5.5K`) | 377.47 tok/s (`4K`) | 402.79 tok/s (`5.5K`) | 634.81 NPU / 582.40 e2e (`chunk=2048`) |
| Prefill (`8.7K`) | 324.53 tok/s | 423.48 tok/s | 597.90 NPU / 554.01 e2e (`chunk=2048`) |
| Prefill (`32K`) | 295.52 tok/s (`110.88s`) | N/A (`16K` ctx tested) | 583.44 NPU / 543.07 e2e (`chunk=2048`), 552.75 NPU / 515.94 e2e (`chunk=1536`) |
| Decode (Raw) | 27.38 tok/s | 15.30 to 16.57 tok/s | 26.42 to 26.83 tok/s |
| Decode (MTP) | 31.78 to 33.65 tok/s | N/A (`blk.40` dropped) | 37.69 greedy / 32.37 sampled / 31.18 at 32K / 29.34 at 64K |
| Peak GPU Temp | 85 to 86 C (52.9W peak) | 52.0 C (33.3W avg) | 50 to 53 C (`chunk=2048`), 51 to 58 C (`chunk=1536`) |
| Memory / Swap | 19.24 GiB `VmHWM` + 20.3 to 23.2 GiB `Cached` | 23.20 GiB `VmHWM` + 24.3 GiB `Cached` + 2.16 GiB swap | 21.33 to 21.42 GiB `VmRSS` (`21.85 GiB` `VmHWM`), 0 swap |

![Benchmark comparison across prefill throughput, decode throughput, and peak GPU temperature for Stock llama.cpp Vulkan, FastFlowLM NPU, and kq4_server Hybrid](./images/benchmark-comparison.svg)

Two methodology caveats matter when reading this table:

- **Weight precision:** The `llama.cpp` baseline used Unsloth's `UD-IQ4_XS` (19.11 GiB) with `IQ4_NL` Engram (10.73 GiB). Both `FastFlowLM` and `kq4_server` ran AMD's native `Q4NX` experts with higher-precision `Q8_0` dense layers, `Q8_0` `lm_head`, and `Q8_0` Engram (20.27 GiB).
- **Context windows and parity:** `FastFlowLM` was measured at 16K context, `llama.cpp` at 32K and 64K, and `kq4_server` at 64K with `Q8_0` KV. Numerical parity against the FastFlowLM CPU oracle measured `cos = 0.973211` (`top10 = 9/10`, `argmax = 760`) on the 83-token prompt and `cos = 0.980490` (`argmax = 1118`, rank #1) on the first decode step.

## What failed, what we cut, and the 4-bit physical floor

Not everything survived into production. I cut Vision (`vision_weight.q4nx`, 962 MiB) rather than juggling a second `.xclbin` hardware context on the NPU. Keeping `kq4_server` text-only freed roughly 690 MiB of RAM headroom for 64K prefix caching and kept NPU context teardown simple.

There is also a hard physical ceiling on how small this model can get at 4-bit precision. The 21.35 GiB `VmRSS` floor is not software bloat:

- **Routed MoE experts:** 32.21B parameters at 4.625 bpw = 17.34 GiB
- **Dense projections and `lm_head` (`Q8_0`):** 2.63 GiB
- **Inline `blk.40` MTP (`Q8_0`):** 0.85 GiB
- **64K `Q8_0` KV cache, prefix checkpoints, and runtime scratch:** ~0.53 GiB

Even at an idealized zero-overhead 4.00 bpw, 32.21B expert parameters still occupy 15.0 GiB raw. Fitting `Qwen4-35B-A3B` into a 16 GB laptop requires either sub-4-bit quantization (which degrades accuracy and loses XDNA 2 AIE2P kernel compatibility) or streaming experts off NVMe (555 MiB per token across 320 active expert blocks, which collapses decode speed). On a 32 GB APU, however, splitting prefill onto the NPU, decode onto Vulkan Wave32, and the 20.27 GiB Engram onto `io_uring` `O_DIRECT` turns every piece of silicon on the die into useful work.

Full source code, shaders, system setup guides, and Phase 0B benchmark telemetry are available at [github.com/edgseu/krackan-qwen4](https://github.com/edgseu/krackan-qwen4).
