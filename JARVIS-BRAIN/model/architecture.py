"""
JARVIS-BRAIN: Transformer Language Model Architecture Specification
Decoder-only autoregressive Transformer with:
- RoPE (Rotary Position Embeddings)
- SwiGLU Gated Activation FFN
- Grouped-Query Attention (GQA)
- RMSNorm pre-normalization
- Zero pretrained weights: initialized completely from random distributions.
"""

import math
from typing import Dict, Any, Optional, Tuple
import torch
import torch.nn as nn
import torch.nn.functional as F

class RMSNorm(nn.Module):
    def __init__(self, dim: int, eps: float = 1e-6):
        super().__init__()
        self.eps = eps
        self.weight = nn.Parameter(torch.ones(dim))

    def _norm(self, x: torch.Tensor) -> torch.Tensor:
        return x * torch.rsqrt(x.pow(2).mean(-1, keepdim=True) + self.eps)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        output = self._norm(x.float()).type_as(x)
        return output * self.weight

class RotaryEmbedding(nn.Module):
    def __init__(self, dim: int, max_seq_len: int = 4096, theta: float = 10000.0):
        super().__init__()
        self.dim = dim
        self.max_seq_len = max_seq_len
        self.theta = theta
        inv_freq = 1.0 / (theta ** (torch.arange(0, dim, 2).float() / dim))
        self.register_buffer("inv_freq", inv_freq, persistent=False)
        self._build_cache(max_seq_len)

    def _build_cache(self, seq_len: int):
        t = torch.arange(seq_len, device=self.inv_freq.device, dtype=self.inv_freq.dtype)
        freqs = torch.outer(t, self.inv_freq)
        emb = torch.cat((freqs, freqs), dim=-1)
        self.register_buffer("cos_cached", emb.cos(), persistent=False)
        self.register_buffer("sin_cached", emb.sin(), persistent=False)

    def forward(self, x: torch.Tensor, seq_len: int) -> Tuple[torch.Tensor, torch.Tensor]:
        if seq_len > self.max_seq_len:
            self._build_cache(seq_len)
        return self.cos_cached[:seq_len], self.sin_cached[:seq_len]

def rotate_half(x: torch.Tensor) -> torch.Tensor:
    x1 = x[..., : x.shape[-1] // 2]
    x2 = x[..., x.shape[-1] // 2 :]
    return torch.cat((-x2, x1), dim=-1)

def apply_rotary_pos_emb(q: torch.Tensor, k: torch.Tensor, cos: torch.Tensor, sin: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
    # cos, sin: [seq_len, dim] -> [1, seq_len, 1, dim]
    cos = cos.unsqueeze(0).unsqueeze(2)
    sin = sin.unsqueeze(0).unsqueeze(2)
    q_embed = (q * cos) + (rotate_half(q) * sin)
    k_embed = (k * cos) + (rotate_half(k) * sin)
    return q_embed, k_embed

class SwiGLU(nn.Module):
    def __init__(self, hidden_size: int, intermediate_size: int):
        super().__init__()
        self.gate_proj = nn.Linear(hidden_size, intermediate_size, bias=False)
        self.up_proj = nn.Linear(hidden_size, intermediate_size, bias=False)
        self.down_proj = nn.Linear(intermediate_size, hidden_size, bias=False)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.down_proj(F.silu(self.gate_proj(x)) * self.up_proj(x))

class GroupedQueryAttention(nn.Module):
    def __init__(self, hidden_size: int, num_heads: int, num_kv_heads: int, max_seq_len: int = 4096):
        super().__init__()
        self.hidden_size = hidden_size
        self.num_heads = num_heads
        self.num_kv_heads = num_kv_heads
        self.head_dim = hidden_size // num_heads
        self.num_queries_per_kv = num_heads // num_kv_heads

        self.q_proj = nn.Linear(hidden_size, num_heads * self.head_dim, bias=False)
        self.k_proj = nn.Linear(hidden_size, num_kv_heads * self.head_dim, bias=False)
        self.v_proj = nn.Linear(hidden_size, num_kv_heads * self.head_dim, bias=False)
        self.o_proj = nn.Linear(num_heads * self.head_dim, hidden_size, bias=False)

    def forward(self, x: torch.Tensor, cos: torch.Tensor, sin: torch.Tensor, mask: Optional[torch.Tensor] = None) -> torch.Tensor:
        batch_size, seq_len, _ = x.shape

        q = self.q_proj(x).view(batch_size, seq_len, self.num_heads, self.head_dim)
        k = self.k_proj(x).view(batch_size, seq_len, self.num_kv_heads, self.head_dim)
        v = self.v_proj(x).view(batch_size, seq_len, self.num_kv_heads, self.head_dim)

        # Apply RoPE
        q, k = apply_rotary_pos_emb(q, k, cos, sin)

        # Transpose for attention: [batch_size, num_heads, seq_len, head_dim]
        q = q.transpose(1, 2)
        k = k.transpose(1, 2)
        v = v.transpose(1, 2)

        # Expand KV heads for GQA if num_kv_heads < num_heads
        if self.num_queries_per_kv > 1:
            k = k.repeat_interleave(self.num_queries_per_kv, dim=1)
            v = v.repeat_interleave(self.num_queries_per_kv, dim=1)

        # Scaled dot-product attention
        scores = torch.matmul(q, k.transpose(-2, -1)) / math.sqrt(self.head_dim)
        if mask is not None:
            scores = scores + mask
        attn_weights = F.softmax(scores, dim=-1)
        output = torch.matmul(attn_weights, v)

        # Restore original dimension
        output = output.transpose(1, 2).contiguous().view(batch_size, seq_len, self.hidden_size)
        return self.o_proj(output)

class TransformerBlock(nn.Module):
    def __init__(self, hidden_size: int, num_heads: int, num_kv_heads: int, intermediate_size: int, eps: float = 1e-6):
        super().__init__()
        self.input_layernorm = RMSNorm(hidden_size, eps=eps)
        self.self_attn = GroupedQueryAttention(hidden_size, num_heads, num_kv_heads)
        self.post_attention_layernorm = RMSNorm(hidden_size, eps=eps)
        self.mlp = SwiGLU(hidden_size, intermediate_size)

    def forward(self, x: torch.Tensor, cos: torch.Tensor, sin: torch.Tensor, mask: Optional[torch.Tensor] = None) -> torch.Tensor:
        # Pre-norm self-attention residual
        h = x + self.self_attn(self.input_layernorm(x), cos, sin, mask)
        # Pre-norm MLP residual
        out = h + self.mlp(self.post_attention_layernorm(h))
        return out

class ModelOutput:
    def __init__(self, logits: torch.Tensor, loss: Optional[torch.Tensor] = None):
        self.logits = logits
        self.loss = loss

    def __iter__(self):
        yield self.logits
        yield self.loss

    def __getitem__(self, key: str):
        if key == "logits":
            return self.logits
        elif key == "loss":
            return self.loss
        raise KeyError(key)

    def get(self, key: str, default: Any = None):
        return getattr(self, key, default)

class JarvisTransformer(nn.Module):
    def __init__(self, config: Dict[str, Any]):
        super().__init__()
        self.config = config
        self.vocab_size = config.get("vocab_size", 32000)
        self.hidden_size = config.get("hidden_size", 4096)
        self.intermediate_size = config.get("intermediate_size", 11008)
        self.num_layers = config.get("num_layers", config.get("num_hidden_layers", 32))
        self.num_heads = config.get("num_attention_heads", 32)
        self.num_kv_heads = config.get("num_key_value_heads", 8)
        self.max_seq_len = config.get("max_position_embeddings", 4096)
        self.eps = config.get("rms_norm_eps", 1e-6)
        self.tie_embeddings = config.get("tie_word_embeddings", False)

        self.embed_tokens = nn.Embedding(self.vocab_size, self.hidden_size)
        self.rotary_emb = RotaryEmbedding(self.hidden_size // self.num_heads, max_seq_len=self.max_seq_len)

        self.layers = nn.ModuleList([
            TransformerBlock(self.hidden_size, self.num_heads, self.num_kv_heads, self.intermediate_size, eps=self.eps)
            for _ in range(self.num_layers)
        ])
        self.norm = RMSNorm(self.hidden_size, eps=self.eps)

        if not self.tie_embeddings:
            self.lm_head = nn.Linear(self.hidden_size, self.vocab_size, bias=False)
        else:
            self.lm_head = None

    def forward(
        self,
        input_ids: torch.Tensor,
        labels: Optional[torch.Tensor] = None,
        targets: Optional[torch.Tensor] = None
    ) -> ModelOutput:
        target_labels = labels if labels is not None else targets
        batch_size, seq_len = input_ids.shape
        cos, sin = self.rotary_emb(input_ids, seq_len)

        # Causal mask for autoregressive generation
        causal_mask = torch.triu(torch.full((seq_len, seq_len), float("-inf"), device=input_ids.device), diagonal=1)

        x = self.embed_tokens(input_ids)
        for layer in self.layers:
            x = layer(x, cos, sin, mask=causal_mask)
        x = self.norm(x)

        if self.tie_embeddings:
            logits = F.linear(x, self.embed_tokens.weight)
        else:
            logits = self.lm_head(x)

        loss = None
        if target_labels is not None:
            # Shift so that tokens < n predict n
            shift_logits = logits[..., :-1, :].contiguous()
            shift_labels = target_labels[..., 1:].contiguous()
            loss_fn = nn.CrossEntropyLoss()
            loss = loss_fn(shift_logits.view(-1, self.vocab_size), shift_labels.view(-1))

        return ModelOutput(logits=logits, loss=loss)

def calculate_model_parameters(config: Dict[str, Any]) -> Dict[str, Any]:
    """Exact mathematical parameter calculations for the specified architecture."""
    vocab_size = config.get("vocab_size", 32000)
    hidden_size = config.get("hidden_size", 4096)
    intermediate_size = config.get("intermediate_size", 11008)
    num_layers = config.get("num_layers", config.get("num_hidden_layers", 32))
    num_heads = config.get("num_attention_heads", 32)
    num_kv_heads = config.get("num_key_value_heads", num_heads)
    tie_embeddings = config.get("tie_word_embeddings", False)

    head_dim = hidden_size // num_heads

    # Embeddings
    embedding_params = vocab_size * hidden_size

    # Attention per layer
    q_params = hidden_size * (num_heads * head_dim)
    k_params = hidden_size * (num_kv_heads * head_dim)
    v_params = hidden_size * (num_kv_heads * head_dim)
    o_params = hidden_size * hidden_size
    layer_attn = q_params + k_params + v_params + o_params

    # SwiGLU MLP per layer: Gate, Up, Down
    layer_mlp = 3 * (hidden_size * intermediate_size)

    # Layer Norms: Input + Post-Attention
    layer_norms = 2 * hidden_size

    per_layer = layer_attn + layer_mlp + layer_norms
    all_layers = num_layers * per_layer

    final_norm = hidden_size
    lm_head = 0 if tie_embeddings else (hidden_size * vocab_size)

    total_params = embedding_params + all_layers + final_norm + lm_head
    non_embedding = total_params - embedding_params

    bf16_gb = round((total_params * 2) / (1024 ** 3), 2)
    fp32_gb = round((total_params * 4) / (1024 ** 3), 2)

    formatted = f"{round(total_params / 1e9, 2)}B" if total_params >= 1e9 else f"{round(total_params / 1e6, 2)}M"

    return {
        "total_parameters": total_params,
        "total_params_formatted": formatted,
        "total_parameters_formatted": formatted,
        "total_parameters_millions": round(total_params / 1e6, 2),
        "total_parameters_billions": round(total_params / 1e9, 3),
        "embedding_parameters": embedding_params,
        "non_embedding_parameters": non_embedding,
        "layer_attention_params": layer_attn,
        "layer_mlp_params": layer_mlp,
        "memory_footprint": {
            "fp16_weights_gb": bf16_gb,
            "training_vram_gb": round(bf16_gb * 4, 2)
        },
        "per_layer_parameters": per_layer,
        "num_layers": num_layers,
        "attention_parameters": num_layers * layer_attn,
        "mlp_parameters": num_layers * layer_mlp,
        "norm_parameters": (num_layers * layer_norms) + final_norm,
        "lm_head_parameters": lm_head,
        "head_dimension": head_dim,
        "gqa_ratio": num_heads // num_kv_heads,
        "memory_footprint_bf16_gb": bf16_gb,
        "estimated_bf16_memory_gb": bf16_gb,
        "estimated_fp32_memory_gb": fp32_gb,
        "module_breakdown": {
            "embedding": embedding_params,
            "attention": num_layers * layer_attn,
            "mlp": num_layers * layer_mlp,
            "norms": (num_layers * layer_norms) + final_norm,
            "lm_head": lm_head
        }
    }
