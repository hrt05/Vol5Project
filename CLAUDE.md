# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Next.js project (version 15.3.3) with TypeScript, bootstrapped with `create-next-app`. The project uses the App Router architecture with React 19.

## Key Development Commands

- `npm run dev` - Start development server on http://localhost:3000
- `npm run build` - Build the application for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint to check for code issues

## Architecture

- **Framework**: Next.js 15.3.3 with App Router
- **Language**: TypeScript with strict mode enabled
- **Styling**: CSS Modules (see `page.module.css`)
- **Fonts**: Geist Sans and Geist Mono from Google Fonts
- **Path Aliases**: `@/*` maps to `./src/*`

## Project Structure

- `src/app/` - App Router pages and layouts
  - `layout.tsx` - Root layout with font configuration
  - `page.tsx` - Home page component
  - `globals.css` - Global styles
- `public/` - Static assets (SVG icons, Next.js logo)

## Configuration

- ESLint extends Next.js core web vitals and TypeScript rules
- TypeScript targets ES2017 with strict mode
- JSX preserved for Next.js processing