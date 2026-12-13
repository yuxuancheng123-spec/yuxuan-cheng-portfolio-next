# Yuxuan Cheng | AI governance research and software

[Visit my portfolio](https://yuxuan-cheng-portfolio-next.vercel.app) · [中文研究说明](https://github.com/yuxuancheng123-spec/china-aigc-compliance-evidence/blob/main/README.zh-CN.md) · [中文审核演示](https://yuxuancheng123-spec.github.io/ai-generated-actor-compliance/web/demo.zh.html)

I study how software handles evidence in synthetic media reviews. Two projects approach that question from different directions.

## Research · From a legal clause to a test

[China AIGC Legal-Clause-to-Control Framework](https://github.com/yuxuancheng123-spec/china-aigc-compliance-evidence) · [Explore the sources](https://yuxuancheng123-spec.github.io/china-aigc-compliance-evidence/explorer/)

What can a program infer from a record that says an AI label passed review? Follow a clause through its interpretation and evidence requirements, then see [what happened when the reviewer’s identity was missing](https://github.com/yuxuancheng123-spec/china-aigc-compliance-evidence/blob/main/examples/boundary-diagnostics.yml).

## Application · Reviewing a proposed use of a face or voice

[AI-Generated Actor Compliance Assessment](https://github.com/yuxuancheng123-spec/ai-generated-actor-compliance) · [Try the demo](https://yuxuancheng123-spec.github.io/ai-generated-actor-compliance/web/)

Start with a voice-training request and follow the evidence through to approval. The [consistency tests](https://github.com/yuxuancheng123-spec/ai-generated-actor-compliance/blob/main/tests/test_engine_parity.py) show how the browser and Python implementations are compared across 600 generated inputs and additional examples.

## Run this website

This repository contains the Next.js portfolio. The research data and assessment code live in the two repositories linked above.

```bash
pnpm install
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Run `pnpm lint` to check the source and `pnpm build` to create a production build.

## Site routes

- `/` — portfolio landing page
- `/about` — personal bio and life cards
- `/contact` — CV, LinkedIn, and email
- `/work/ai-generated-actor-compliance` — synthetic-media privacy engineering case-management prototype
- `/research/china-aigc-legal-clause-to-control` — legal-clause-to-control governance research framework
- `/projects/china-ai-compliance` — legacy redirect to the China framework
- `/research` — current research focus
