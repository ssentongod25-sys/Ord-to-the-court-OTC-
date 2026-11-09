# VOLLEYWORLD PRO — Build, Architecture & Platform Guide

## 1. Live WebGL 3D Vertical Slice & Full Game (Port 3000)
This workspace runs an immediately playable 3D WebGL / Three.js + Express/WebSocket implementation of **VOLLEYWORLD PRO** directly in the browser, sharing the exact aerodynamic physics, 6-zone FIVB ruleset, 14-attribute skill model, 6-tier Team AI, Career Mode, Tournament Bracket, Training Academy, Replay Studio, and Server-Authoritative Multiplayer architecture.

### Commands
- `npm run dev` — Starts Express + Vite + WebSocket authoritative server on `http://localhost:3000`
- `npm test` — Runs automated deterministic physics, FIVB rules, rotation, AI rally, and save recovery test suite
- `npm run build` — Compiles production client bundle

## 2. Building the Native Unreal Engine 5.4 C++ Project Locally
Because this cloud container does not have Epic Games UnrealBuildTool (`UBT`) installed, native UE5 compilation must be run on a workstation with **Unreal Engine 5.4+** and Visual Studio 2022 (Windows) or Xcode 15+ (macOS/iOS) / Android NDK r25b:
1. Open `/unreal_project/VolleyWorldPro/VolleyWorldPro.uproject` in Unreal Engine 5.4.
2. Right-click `VolleyWorldPro.uproject` -> **Generate Visual Studio / Xcode project files**.
3. Build target `VolleyWorldEditor` (`Development Editor`, `Win64` or `Mac`).
4. For Dedicated Server builds, compile target `VolleyWorldServer` and connect to the TypeScript matchmaking API + PostgreSQL schema in `Backend/schema.sql`.
