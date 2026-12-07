# Experiment Folder Manager

[日本語](README.md) | English

An Electron desktop application to batch-generate folder hierarchies based on combinations of experimental conditions, copy target paths, and monitor completion status (file counts) in real time.

## Features

* **Select (Drum Roll Picker)**: Intuitively select conditions along each axis using the mouse wheel or arrow keys, and copy the target folder path to the clipboard with one click (or automatically). Color-coded indicators show completed, pending, and skipped states.
* **Setup (Condition Table Editor)**: Define experimental conditions, trial counts `(n)`, and completion rules (required file count and extension) in a grid table, then batch-create all target folders. Supports linking multiple tables hierarchically (`Attach to`).
* **Status (Tree / Table View)**:
  * **Tree View**: Visualize the folder hierarchy as a horizontal tree. Click to select, double-click to open in Explorer/Finder, right-click to add sibling folders or delete folders (with content summary confirmation), and click a selected folder's name to rename it inline like Windows Explorer.
  * **Table View**: View completion progress in a matrix table (right-click to toggle skip).
* **Log & Settings**: Automatically watches folders for new files and logs updates. Supports Japanese / English UI, customizable done/pending colors, and Always on Top (`PIN`).

## Requirements

* Windows / Ubuntu (Linux) / macOS
* [Node.js](https://nodejs.org/) (v18 or later recommended)

## Setup & Run

```bash
git clone https://github.com/soumen-86/experiment-folder-manager.git
cd experiment-folder-manager
npm install
npm start
```

Or use the included launcher scripts (which automatically run `npm install` on first launch):

* **Windows**: Double-click `start.bat`
* **Ubuntu / Linux / macOS**: Run `./start.sh`

## Project Structure

```text
experiment-folder-manager/
├── main.js          # Electron main process (file ops, watcher, store)
├── preload.js       # Preload bridge API
├── package.json     # Dependencies & scripts
├── start.bat        # Windows launcher
├── start.sh         # Linux / macOS launcher
└── renderer/
    ├── index.html   # UI layout
    ├── style.css    # Stylesheet
    └── app.js       # UI rendering & state management
```

## Data Storage

Profiles and settings are stored in your OS user data directory (`store_v2.json`), not inside the repository.

## Screenshots

<!-- Place images in docs/ and uncomment below if needed -->
<!--
| Select | Setup | Status (Tree) |
| :---: | :---: | :---: |
| ![Select](docs/select.png) | ![Setup](docs/setup.png) | ![Status](docs/status.png) |
-->

## License

This software is **free to use for personal and commercial purposes**, but **redistribution and reverse engineering are prohibited**. The author assumes no responsibility for any damages or data loss resulting from the use of this software.

See [LICENSE](./LICENSE) for details.
