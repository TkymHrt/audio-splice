# Audio Splice

Windows desktop. A project is a library of original recordings and an ordered list of clips. The library stays on the left. The upper editor always shows the original time scale. The lower sequence shows the actual output order, with source colors repeated in the waveform, index and clip rows. Keep time labels aligned and visible even when filenames truncate. Show actions beside their targets. Reserve the main accent for adding audio and exporting.

## Visual system

Use semantic colors in theme.json. Background separates the library from the work surface. Use the same spacing steps throughout (4, 8, 12, 16, 24). Controls use rounded-md, waveform panels rounded-lg. Text sizes follow xs, sm, base and xl. Use the normal and semibold weights. The shared controls live in src/ui.

## Motion

- Buttons change their background on hover, press and keyboard focus. Suppress transitions with reduced motion.
- Waveform selection and the playhead follow the pointer and audio clock directly. Do not ease time positions.
- Dragging a clip highlights its destination. Order changes on drop.
- During file operations show the task in the status bar. No looping decorative motion.
- The output format picker sits beside Export. Its menu opens from the trigger, highlights the active row and reflects selection in the footer immediately. Honor reduced motion.
