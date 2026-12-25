# Training Engine

Houses the training loop, state machine, optimizer configuration, and checkpoint manager.

## Key Components
- `training_controller.py`: Thread-safe state machine managing states: `IDLE`, `RUNNING`, `PAUSED`, `STOPPED`. Training can never start automatically.
- `trainer.py`: Core execution loop managing micro-batches, forward propagation, loss calculation, backward propagation, gradient accumulation, and gradient clipping.
- `optimizer.py`: AdamW optimizer with decoupled weight decay for 2D weight matrices and cosine learning rate scheduler with linear warmup.
- `checkpoint_manager.py`: Atomic saving and loading of model weights, optimizer states, step counters, and experiment telemetry.
