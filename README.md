# JARVIS AR HUD Interface

An advanced AR Head-Up Display system powered by real-time computer vision and AI. Features face tracking, hand gesture recognition, and an interactive 3D globe with live metrics display.

## Features

### ✨ Core Capabilities

- **Real-time Head Tracking**: Uses MediaPipe to track user's face with sub-pixel accuracy
- **Hand Gesture Recognition**: Detects hand position and pinch gestures for intuitive interaction
- **3D Interactive Globe**: Beautifully rendered sphere with particle effects and dynamic lighting
- **AI Voice Interface**: Google Gemini-powered conversational AI with real-time audio I/O
- **Dynamic HUD Display**: Floating metrics panel with biometric data and system status
- **Responsive Design**: Works on desktop, tablet, and mobile devices

### 📊 Key Components

1. **Head-Up Display (HUD)**: Tracks user's head position with offset to the right side, displaying:
   - Heart Rate (BPM)
   - Blood Pressure (mmHg)
   - Body Temperature (°C)
   - Real-time system status and hexadecimal scan data

2. **3D Globe**: Left-center positioned interactive sphere featuring:
   - Wireframe rendering with additive blending
   - Particle effects representing continental data points
   - Smooth rotation controlled by hand gestures
   - Color-coded interaction states (cyan when idle, orange when active)
   - Equatorial and polar ring structures

3. **Hand Gesture Control**:
   - **Pinch Gesture**: Controls globe scale (vertical positioning of pinch)
   - **Hand Position**: Controls globe rotation (horizontal and vertical movement)
   - **Idle State**: Auto-rotating background display

4. **Voice Interface (J.A.R.V.I.S.)**:
   - One-button voice activation
   - Real-time audio processing with visual feedback
   - Error recovery and automatic retry
   - API key validation

## Installation

### Prerequisites

- Node.js 18+ or higher
- npm or yarn package manager
- Modern web browser with WebGL support (Chrome, Firefox, Edge, Safari)
- Webcam/USB camera (for face and hand tracking)
- Microphone (optional, for voice features)

### Setup Steps

1. **Clone or extract the repository**
   ```bash
   cd jarvis_hud_ui
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure API Key**
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Get your Google Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey)
   - Add it to the `.env` file:
     ```
     GEMINI_API_KEY=your_actual_api_key_here
     API_KEY=your_actual_api_key_here
     ```

4. **Grant permissions**
   - When prompted, allow camera and microphone access
   - Some browsers require HTTPS for full feature support

## Development

### Start Development Server

```bash
npm run dev
```

Opens at `http://localhost:3000` (or next available port).

### Build for Production

```bash
npm run build
```

Creates an optimized production build in the `dist/` folder.

### Preview Production Build

```bash
npm run preview
```

## Usage

### Basic Operation

1. **Allow Permissions**: Grant camera access when prompted
2. **Wait for Loading**: Models will initialize (AI loading screen appears)
3. **Face Tracking**: Your face will automatically be detected and tracked
4. **HUD Display**: A metrics panel appears to the right of your face

### Hand Gestures

- **Show Your Hand**: Position hand in front of camera
- **Pinch to Scale**: Bring thumb and index finger together to control globe size
  - Move hand up/down while pinching to increase/decrease size
- **Rotate Globe**: Move hand without pinching to rotate globe
  - Left-right movement controls horizontal rotation
  - Up-down movement controls vertical rotation
- **Release to Idle**: Stop gesturing to return to auto-rotation

### Voice Commands

1. **Click Microphone Button**: Bottom center of screen (cyan button)
2. **Speak**: Your voice is analyzed in real-time
3. **Listen**: J.A.R.V.I.S. responds with generated speech and actions
4. **Click to Stop**: Press the button again or wait for response completion

## Project Structure

```
jarvis_hud_ui/
├── App.tsx                  # Main application component with tracking logic
├── components/
│   ├── HUD.tsx             # Head-Up Display with metrics
│   ├── Globe.tsx           # 3D interactive globe
│   └── JarvisVoice.tsx    # Voice interface component
├── index.tsx               # React entry point
├── index.html              # HTML template
├── index.css               # Global styles and animations
├── vite.config.ts         # Vite build configuration
├── tsconfig.json          # TypeScript configuration
├── package.json           # Dependencies and scripts
├── .env                   # Environment variables (local)
├── .env.example           # Example environment variables
└── README.md              # This file
```

## Technical Stack

### Frontend
- **React 19.2**: UI component framework
- **TypeScript 5.8**: Static typing
- **Tailwind CSS**: Utility-first styling
- **Vite 6.2**: Lightning-fast build tool

### 3D Graphics
- **Three.js 0.181**: WebGL 3D graphics library
- **@react-three/fiber 9.4**: React renderer for Three.js

### Computer Vision
- **MediaPipe 0.10**: Face and hand landmark detection
  - Face Landmarker: 468 facial landmarks
  - Hand Landmarker: 21 hand joint landmarks per hand

### AI & Audio
- **Google Gemini API**: Large Language Model for conversational AI
- **Web Audio API**: Real-time audio processing and playback

## Configuration

### Environment Variables

```env
# Google Gemini API key (required for voice features)
GEMINI_API_KEY=your_key_here
API_KEY=your_key_here  # Alternative variable name
```

### Camera Settings

The app requests these camera capabilities:
- Resolution: 1920x1080 (ideal)
- Facing mode: User-facing camera
- Echo cancellation: Enabled (audio)
- Noise suppression: Enabled (audio)
- Auto gain control: Enabled (audio)

## Performance Optimization

### Rendering
- Additive blending for particle effects
- Depth write disabled for overlay rendering
- Optimized geometry LOD for globe

### Processing
- Efficient landmark detection with GPU acceleration
- Smooth animation interpolation with easing functions
- Debounced state updates to prevent unnecessary re-renders

### Network
- Lazy loading of MediaPipe models from CDN
- Minimal bundle size with tree-shaking

## Browser Compatibility

| Browser | Status | Notes |
|---------|--------|-------|
| Chrome | ✅ Full Support | Recommended for best performance |
| Firefox | ✅ Full Support | Excellent WebGL support |
| Edge | ✅ Full Support | Based on Chromium |
| Safari | ✅ Full Support | macOS 12+ recommended |
| Opera | ✅ Full Support | Chromium-based |

## Troubleshooting

### Camera Not Working
- Check browser permissions in settings
- Try a different browser
- Ensure camera is not in use by another application
- Try reloading the page

### Models Not Loading
- Check your internet connection
- Verify CDN access to `cdn.jsdelivr.net` and `storage.googleapis.com`
- Clear browser cache and reload

### Voice Features Not Working
- Verify `GEMINI_API_KEY` is set correctly in `.env`
- Check Google Cloud Console for API quota
- Ensure microphone is allowed in browser permissions
- Check browser console for detailed error messages

### Poor Performance
- Close other browser tabs and applications
- Reduce number of active applications
- Try lowering screen resolution
- Check GPU acceleration is enabled in browser

### Hand Gestures Not Detected
- Ensure adequate lighting
- Position hand clearly in front of camera
- Keep hand and face in frame simultaneously
- Try positioning against contrasting background

## API Key Setup Guide

1. Visit [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Click "Get API Key"
3. Select your project or create a new one
4. Copy the generated API key
5. Paste into `.env` file:
   ```
   GEMINI_API_KEY=your_key_here
   ```
6. Reload application

⚠️ **Never commit `.env` file to version control**

## Production Deployment

### Building for Production

```bash
npm run build
```

### Deployment Options

1. **Vercel** (Recommended)
   ```bash
   npm i -g vercel
   vercel
   ```

2. **GitHub Pages**
   ```bash
   npm run build
   # Deploy dist/ folder
   ```

3. **Traditional Hosting**
   - Copy contents of `dist/` to web server
   - Ensure HTTPS is enabled
   - Configure CORS if calling APIs from different domain

### Environment Variables in Production

Set `GEMINI_API_KEY` in your hosting platform's environment variables:
- **Vercel**: Settings → Environment Variables
- **GitHub Pages**: Secrets (requires build step)
- **Traditional Hosting**: Server environment or .env file

## Performance Metrics

### Typical Performance (Desktop, Chrome)

- **Initial Load**: 2-3 seconds
- **Face Detection FPS**: 30 FPS
- **Hand Detection FPS**: 30 FPS
- **3D Rendering**: 60 FPS
- **Bundle Size**: 1.4 MB (minified), 388 KB (gzipped)

## Security Considerations

- ✅ API keys stored locally in `.env` (never committed)
- ✅ All camera data processed locally (no storage)
- ✅ Audio sent to Gemini API with encryption (HTTPS)
- ✅ No tracking or analytics by default
- ⚠️ Always use HTTPS in production
- ⚠️ Rotate API keys periodically

## Limitations

- Requires modern browser with WebGL support
- Face and hand detection work best in well-lit environments
- Works best with one person in frame at a time
- Voice features require internet connection
- Camera access required for full functionality

## Future Enhancements

- [ ] Multi-person tracking
- [ ] 3D hand pose estimation
- [ ] Gesture recording and playback
- [ ] Custom globe textures and data layers
- [ ] Offline mode with pre-cached models
- [ ] Mobile app version (React Native)
- [ ] Extended reality (XR) support

## License

MIT License - See LICENSE file for details

## Credits

- Built with [React](https://react.dev/)
- 3D Graphics by [Three.js](https://threejs.org/)
- Computer Vision by [MediaPipe](https://mediapipe.dev/)
- AI powered by [Google Gemini](https://gemini.google.com/)
- Styling with [Tailwind CSS](https://tailwindcss.com/)

## Support & Issues

For bugs, feature requests, or questions:
1. Check existing issues on GitHub
2. Open a new issue with detailed description
3. Include browser, OS, and steps to reproduce

## Version History

### v1.0.0 - Production Ready (2025)
- ✅ Full face and hand tracking with error handling
- ✅ 3D interactive globe with optimized rendering
- ✅ Voice interface with Gemini API and retry logic
- ✅ Real-time metrics display with smooth animations
- ✅ Comprehensive error recovery
- ✅ Production build optimization
- ✅ Complete documentation
*   **Tracking Drift**: The video feed is set to fill the screen to ensure tracking accuracy. If you resize the window aggressively, refresh to recalibrate the tracking aspect ratio.
*   **Audio Echo**: Use headphones if possible to prevent the microphone from picking up J.A.R.V.I.S.'s output.
*   **Connection Error**: If voice fails to connect, ensure you are using a modern browser (Chrome/Edge/Safari) and have stable internet.

##  Mobile Support
The interface automatically adjusts for mobile screens, centering the HUD and scaling the UI elements for touch-based or handheld interaction.
