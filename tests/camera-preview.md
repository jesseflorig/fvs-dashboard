# Camera preview visual regression check

1. Open Cameras at phone and desktop widths. Compare each card with its full Frigate frame.
2. Check that the fleet name, timestamp and lower camera label are hidden. The card heading and connection indicator should remain visible.
3. For a 640 × 480 frame, verify that rows 48 through 431 fill the 20:9 preview with both side edges visible. Compare against the same area in the full 16:9 view to check proportions.
4. Open a card in Home Assistant and check a recorded clip. Both should retain the full frame and camera overlays.
