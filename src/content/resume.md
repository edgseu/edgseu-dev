---
title: "Resume"
description: "Cloud & Platform Engineer resume: Azure and AWS infrastructure, Terraform, Kubernetes, GitOps, CI/CD security, Microsoft Sentinel, and Linux systems."
---

<!-- original google docs link: https://docs.google.com/document/d/1ZrAldOszfPJDABMXIZNmIJjfPPc6Q0LtUNZALdv5lqI/export?format=pdf -->

## PROFESSIONAL SUMMARY

Cloud & Platform Engineer (Microsoft Certified AZ-104, CompTIA Security+) with 3+ years of hands-on experience operating, automating, and securing multi-cloud infrastructure across AWS and Microsoft Azure. Experienced in Kubernetes (EKS, AKS), Helm, Terraform, Argo CD GitOps, CI/CD pipelines, Linux systems, and observability (Prometheus, Grafana, Azure Monitor) to improve developer workflows, deployment reliability, and L2 incident resolution.

## TECHNICAL SKILLS

- **Containers, Orchestration & GitOps:** Kubernetes (EKS, AKS), Docker, Buildah, Helm, Argo CD, Kyverno
- **Cloud Platforms & IaC:** AWS (EKS, RDS, VPC, CloudWatch, IAM), Microsoft Azure (VNets, NSGs, RBAC, Azure Monitor, Log Analytics, Storage), Terraform, Ansible
- **CI/CD & Automation:** GitHub Actions, GitLab CI, Jenkins, Linux (Ubuntu, RHEL), Bash, Python
- **Observability & Security:** Prometheus, Grafana, Azure Monitor, Log Analytics, Microsoft Sentinel (KQL), Trivy, Checkov, Gitleaks, Bandit, Syft, Cosign
- **Identity & Governance:** Microsoft Entra ID, Azure RBAC, PIM, JIT Access, SSO, CIS Benchmarks, NIST CSF

## PROFESSIONAL EXPERIENCE

### L2 Cloud Infrastructure Associate Engineer

**Drona Pay, Mumbai** · May 2024 – Nov 2026

- Supported CI/CD infrastructure validation using Checkov, Gitleaks, and Trivy to catch IaC misconfigurations, exposed secrets, and vulnerable packages prior to production deployments.
- Investigated, troubleshot, and resolved L2 infrastructure, deployment, and security incidents across enterprise cloud environments, improving service restoration speed and operational reliability.
- Supported Single Sign-On (SSO), privileged-access (PIM), and Just-In-Time (JIT) access implementations across client and internal cloud platforms enforcing least-privilege principles.
- Analyzed quarterly external audits across production cloud environments, tracked remediation of 20+ CIS-aligned findings, and documented operational control exceptions.

### Azure Cloud Administrator Intern

**AICTE, New Delhi** · May 2022 – Feb 2024

- Administered Azure Virtual Networks (VNets), Network Security Groups (NSGs), and Azure IAM RBAC policies for 1,000+ internal users adhering to least-privilege principles.
- Monitored and supported enterprise cloud workloads across Microsoft Azure tenants using Azure Monitor and Log Analytics Workspace to improve incident turnaround efficiency.
- Audited idle Azure cloud resources and unattached storage volumes to optimize monthly cloud infrastructure overhead.

## KEY PROJECTS

### Secure DevSecOps Platform

[github.com/edgseu/devsecops-pipeline-project](https://github.com/edgseu/devsecops-pipeline-project)

Terraform, Kubernetes (EKS), GitHub Actions, Kyverno, Argo CD, Syft, Cosign

- Built Terraform-managed cloud infrastructure featuring private subnets/nodes, encrypted relational databases, and segmented VPC networking.
- Engineered automated CI/CD pipelines integrated with Gitleaks, Bandit, pip-audit, and Trivy, alongside Syft SBOM generation, Cosign image signing, and Argo CD GitOps deployments.
- Enforced runtime cluster policies with Kyverno to mandate signed container images, non-root execution, and approved registries.

### Cloud Sentinel & Honeypot Lab

[github.com/edgseu/cowrie-sentinel-lab](https://github.com/edgseu/cowrie-sentinel-lab)

Azure, Terraform, NSGs, Azure Monitor Agent, Log Analytics, Microsoft Sentinel, KQL

- Provisioned automated Azure cloud infrastructure using Terraform, isolating workloads within a private subnet protected by strict NSG egress rules.
- Configured an end-to-end telemetry pipeline streaming CEF event logs via rsyslog and the Azure Monitor Agent into a Log Analytics Workspace.
- Authored custom KQL scheduled detection rules in Microsoft Sentinel mapped to MITRE ATT&CK to identify and alert on brute-force activity.

## EDUCATION

### B.Tech in Computer Science & Engineering

**Technocrats Institute of Technology (Excellence)** · 2018 – 2022

## CERTIFICATIONS

- CompTIA Security+ (SY0-701)
- Azure Administrator Associate (AZ-104)
- Google Cybersecurity Professional Certificate
- Cisco Splunk for AIOps (CAIOP)
