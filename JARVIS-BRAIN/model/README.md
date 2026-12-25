# Model Module

Contains the PyTorch implementation of the custom JARVIS decoder-only transformer architecture.

## Architectural Highlights
- **RMSNorm**: Root Mean Square Layer Normalization for fast, numerically stable pre-normalization.
- **RoPE (Rotary Position Embeddings)**: Relative position encoding injected directly into query and key projections.
- **SwiGLU**: Swish-Gated Linear Unit feedforward networks with $\frac{8}{3}$ hidden dimension scaling.
- **Grouped-Query Attention (GQA)**: Multi-head attention with grouped key-value heads for lower memory footprint and high inference throughput.
- **Initialization**: 100% random Gaussian initialization ($\mathcal{N}(0, 0.02)$ with depth-scaled residual projections). Zero pretrained weights are ever used.
