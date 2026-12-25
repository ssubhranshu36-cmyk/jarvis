# Configs Directory

Declarative configuration files for model architecture, training hyperparameters, and tokenizer specifications.

## Configuration Files
1. `model_config.yaml`:
   - Specifies architectural parameters: hidden dimensions, layer depth, attention heads, key-value heads (GQA), context length, RoPE theta base, RMSNorm epsilon, and SwiGLU expansion multiplier.
2. `training_config.yaml`:
   - Specifies optimizer hyperparameters: AdamW learning rate, weight decay, betas, cosine warmup schedule, batch size, gradient accumulation steps, and gradient clipping threshold.
3. `tokenizer_config.yaml`:
   - Specifies vocabulary size, tokenization algorithm (BPE), special token mappings (`<pad>`, `<unk>`, `<s>`, `</s>`, `<jarvis>`, `</jarvis>`), and byte fallback options.
