# Evaluation Module

Provides offline validation metrics and sample generation for model checkpoints.

## Key Metrics
- **Cross-Entropy Loss**: Standard next-token negative log likelihood.
- **Perplexity**: $\exp(\text{loss})$ measuring model surprise on held-out evaluation sets.
- **Token Accuracy**: Percentage of correct top-1 predicted tokens.

## Interactive Testing
- `evaluator.py`: Allows generating sample responses using temperature, top-k, and top-p sampling against trained checkpoints.
