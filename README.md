
# J.A.R.V.I.S. AR Interface

A Tony Stark inspired Augmented Reality Heads-Up Display (HUD) web application. This project combines computer vision for face and hand tracking, 3D holographic visualizations, and advanced generative AI for real-time voice interaction.

##  Features

*   **Real-time Face Tracking**: Biometric HUD elements lock onto your face and follow your movements in the video feed with high precision.
*   **Hand Gesture Control**: Use your hand to interact with the holographic globe.
    *   **Pinch (Index + Thumb)**: Scale/Zoom the globe. Move your hand up/down while pinching.
    *   **Move (Index Finger)**: Rotate the globe. Move your finger left/right.
*   **Voice Interaction (Gemini Live)**: Talk to J.A.R.V.I.S. naturally. It uses the `gemini-2.5-flash-native-audio` model for low-latency, human-like voice conversations.
*   **3D Holographics**: A reactive 3D globe visualization built with React Three Fiber.
*   **Cinematic Aesthetics**: Styled with Tailwind CSS for that "Stark Industries" look (scanlines, vignettes, glowing cyan accents).
*   **Responsive Design**: Works on Desktop and Mobile.

##  Tech Stack

*   **Frontend**: React 19, Tailwind CSS
*   **3D Graphics**: Three.js, @react-three/fiber
*   **Computer Vision**: Google MediaPipe (Face Landmarker, Hand Landmarker)
*   **AI/Voice**: Google GenAI SDK (Gemini Live API)

##  Setup & Configuration

1.  **API Key**: This application requires a valid Google Gemini API Key.
    *   Get one at [aistudio.google.com](https://aistudio.google.com).
    *   The app expects the key to be available via `process.env.API_KEY`.

2.  **Permissions**:
    *   Allow Camera access when prompted (for AR tracking).
    *   Allow Microphone access when activating Voice Mode.

##  Controls

### Hologram Interaction
1.  Raise your hand into the camera view.
2.  A target reticle will appear on your index finger.
3.  **Rotate**: Simply move your index finger around the screen.
4.  **Zoom**: Pinch your index finger and thumb together and move your hand up/down.

### Voice Command
1.  Click the Arc Reactor button at the bottom center.
2.  Wait for the status to change to "LISTENING".
3.  Speak naturally. J.A.R.V.I.S. will reply via audio.
4.  Click again to deactivate.

##  Troubleshooting

*   **"API KEY MISSING"**: Ensure your environment variable is set correctly.
*   **Tracking Drift**: The video feed is set to fill the screen to ensure tracking accuracy. If you resize the window aggressively, refresh to recalibrate the tracking aspect ratio.
*   **Audio Echo**: Use headphones if possible to prevent the microphone from picking up J.A.R.V.I.S.'s output.
*   **Connection Error**: If voice fails to connect, ensure you are using a modern browser (Chrome/Edge/Safari) and have stable internet.

##  Mobile Support
The interface automatically adjusts for mobile screens, centering the HUD and scaling the UI elements for touch-based or handheld interaction.
