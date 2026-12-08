import { Config } from "@remotion/cli/config";

// Export quality. Dark, flat canvases with thin text are the worst case for video compression: JPEG frames and
// Remotion's default bitrate (~1 Mbps here) showed blocking, banding and soft text. PNG frames (lossless, no
// chroma loss on coloured text), a low CRF, and BT.709 tagging so players show the theme's colours as designed.
Config.setVideoImageFormat("png");
Config.setCrf(15);
Config.setPixelFormat("yuv420p");
Config.setColorSpace("bt709");
