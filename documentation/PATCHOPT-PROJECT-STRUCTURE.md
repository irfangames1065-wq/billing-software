# Patchopt Project Structure & Monorepo Architecture

The `billing.patchopt.com/` workspace is structured as a modern, modular npm monorepo.

```
billing.patchopt.com/
│
├── source/
│   ├── client/                  # React 19 / Vite 6 Single Page Application
│   │   ├── src/                 # Client UI source code
│   │   ├── package.json         # Client dependencies
│   │   ├── vite.config.ts       # Vite build configuration (aliased to ../shared)
│   │   └── tsconfig.json        # TypeScript configuration
│   │
│   ├── server/                  # Fastify v5 Node.js Backend API
│   │   ├── src/                 # Server routes, database models, utilities
│   │   ├── package.json         # Server dependencies
│   │   └── tsconfig.json        # TypeScript backend configuration
│   │
│   └── shared/                  # Shared Zod Schemas & Types
│       ├── src/schema.ts        # Zod DTOs linked to server schema
│       └── package.json         # @billing-app/shared definition
│
├── packages/
│   └── extension/               # Chrome Manifest V3 automation extension
│
├── database/
│   ├── schema/                  # schema.sql DDL definitions
│   ├── migrations/              # Versioned non-destructive migrations
│   ├── documentation/           # Migration audit reports & field dictionaries
│   └── backups/                 # Verified SQL database snapshots
│
├── public/                      # Static assets, logos, and OCR trained data
├── uploads-reference/           # Customer document attachments reference
│
├── deployment/
│   ├── cpanel/                  # Passenger runners (app.cjs, .htaccess)
│   ├── production-build/        # Working reference extracted from 27MB backup
│   └── scripts/                 # Automated cPanel release builder (build-cpanel.js)
│
├── documentation/
│   ├── architecture/            # System designs & diagrams
│   ├── audits/                  # Source, database, and configuration audits
│   ├── features/                # Module functional specifications
│   ├── bugs/                    # Bug tracking and resolution history
│   ├── testing/                 # Test plans and coverage reports
│   └── deployment/              # cPanel Passenger hosting procedures
│
├── tests/
│   ├── unit/                    # Core calculation & tax unit tests
│   ├── integration/             # Shared schema DTO integration tests
│   └── api/                     # Route contracts & sequencing tests
│
├── scripts/                     # Operational utilities & forensics
├── backups/                     # Recovery archives
├── releases/                    # Built production ZIP packages
│
├── package.json                 # Monorepo root package.json (workspaces)
├── .env.example                 # Sanitized patchopt environment template
├── .gitignore                   # Standard monorepo ignore rules
└── README.md                    # Workspace guide and quickstart
```
