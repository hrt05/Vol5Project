# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a comprehensive productivity application built with Next.js 15.3.3 and TypeScript. The application integrates Google services (Gmail, Calendar) with AI-powered features for email analysis, task management, and group collaboration.

## Key Development Commands

- `npm run dev` - Start development server on http://localhost:3000
- `npm run build` - Build the application for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint to check for code issues
- `docker-compose up -d` - Start PostgreSQL database (port 5433)
- `npx prisma migrate dev` - Run database migrations
- `npx prisma studio` - Open Prisma Studio for database management
- `npx prisma generate` - Generate Prisma client

## Architecture

### Core Stack
- **Framework**: Next.js 15.3.3 with App Router
- **Language**: TypeScript with strict mode enabled
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js with Google OAuth
- **AI Integration**: Google Gemini API for email analysis
- **External APIs**: Google Calendar API, Gmail API
- **UI**: React 19 with CSS Modules and Lucide React icons

### Database Models
- **User**: Core user management with NextAuth integration
- **Chat**: AI chat history storage
- **Group**: Team/group management system
- **GroupMember**: Group membership with role-based access
- **GroupInvite**: Email-based invitation system with tokens
- **GroupEvent**: Calendar events with group synchronization

### Key Features
1. **Google Authentication**: OAuth integration with session management
2. **Gmail Integration**: Email fetching, analysis, and task extraction
3. **AI-Powered Analysis**: Gemini API for email content analysis, deadline extraction, and task prioritization
4. **Calendar Management**: Google Calendar sync with group event sharing
5. **Group Collaboration**: Team management with invitation system
6. **Task Management**: AI-extracted tasks with deadline tracking

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── auth/          # NextAuth endpoints
│   │   ├── calendar/      # Calendar sync APIs
│   │   ├── chat/          # AI chat API
│   │   ├── groups/        # Group management APIs
│   │   └── invites/       # Invitation handling
│   ├── calendar/          # Calendar page
│   ├── groups/           # Group management page
│   ├── invite/           # Invitation acceptance page
│   ├── mail/             # Gmail interface page
│   └── layout.tsx        # Root layout with SessionProvider
├── components/           # React components
│   ├── auth/            # Authentication components
│   ├── calendar/        # Calendar-related components
│   ├── groups/          # Group management components
│   ├── invite/          # Invitation components
│   ├── mail/            # Gmail interface components
│   └── ui/              # Shared UI components
├── hooks/               # Custom React hooks
├── lib/                 # Utility libraries
├── services/            # External service integrations
├── types/               # TypeScript type definitions
└── constants/           # Application constants
```

## Development Guidelines

### Environment Variables
Required environment variables (check `.env`):
- `DATABASE_URL` - PostgreSQL connection string
- `GOOGLE_CLIENT_ID` - Google OAuth client ID
- `GOOGLE_CLIENT_SECRET` - Google OAuth client secret
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key
- `NEXTAUTH_URL` - NextAuth base URL
- `NEXTAUTH_SECRET` - NextAuth secret key

### Google API Scopes
The application requires these Google API scopes:
- `email` - User email access
- `profile` - User profile information
- `https://www.googleapis.com/auth/gmail.readonly` - Gmail read access
- `https://www.googleapis.com/auth/calendar` - Calendar read/write access

### Database Operations
- Always run `npx prisma generate` after schema changes
- Use `npx prisma migrate dev` for development migrations
- Database runs on port 5433 (not default 5432) to avoid conflicts

### Component Patterns
- Components use CSS Modules for styling (`.module.css` files)
- Shared components in `components/ui/`
- Feature-specific components in feature directories
- Custom hooks for complex state logic and API interactions

### API Route Structure
- Authentication handled via NextAuth middleware
- Database operations use Prisma client
- Error handling includes proper HTTP status codes
- API routes follow RESTful conventions

### AI Integration
- Gemini service handles email analysis and task extraction
- Includes safety settings and content filtering
- Graceful fallbacks when AI services are unavailable
- Rate limiting implemented for batch operations