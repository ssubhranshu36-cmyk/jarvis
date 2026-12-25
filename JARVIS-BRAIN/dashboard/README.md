# Dashboard Frontend

The research and development dashboard for JARVIS-BRAIN.

## Technology Stack
- React 18
- Vite
- Tailwind CSS
- Lucide React Icons
- WebSocket client for live telemetry

## Studio Modules
1. **Overview / Control Center**: Global system status, dataset summaries, training state, and quick controls.
2. **Dataset Manager**: Category-based file browser, manual uploader, format validator, sample preview.
3. **Tokenizer Studio**: BPE configuration, manual training on local files, vocabulary search, live encode/decode test.
4. **Model Studio**: Architectural parameter editor, parameter count and VRAM estimator, random initialization verifier.
5. **Training Studio**: Hyperparameter configuration, manual control buttons (Start/Pause/Resume/Stop), live loss curves, step metrics, and terminal log stream.
6. **Evaluation Studio**: Perplexity calculation on evaluation datasets, generation testing with temperature controls.
7. **Checkpoint Manager**: Complete catalog of saved `.pt` weights, metadata inspection, and deletion.
8. **Experiment Manager**: Comparative analysis of hyperparameters and final loss across runs.
