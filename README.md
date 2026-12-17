# PdfQrManager

**A PDF Document Management and QR Code Generation System**

PdfQrManager is a web-based document management application designed to simplify PDF handling and document distribution through QR codes.

The application allows administrators to upload, organize, manage, and distribute PDF documents. Each uploaded document can be associated with a unique QR code, making it easier for users to access documents by scanning the generated code.

The project demonstrates practical implementation of backend development, file handling, authentication, database management, cloud storage integration, and QR code generation.

## Live Demo

- **Application:** https://pdfqrmanager.onrender.com
- **GitHub Repository:** https://github.com/olapaylink-dev/PdfQrManager

## Key Features

- **Admin Authentication:** Secure administrator login and session-based authentication.
- **PDF Upload:** Upload PDF documents through the application.
- **QR Code Generation:** Generate QR codes associated with uploaded documents.
- **Document Management:** View and manage uploaded documents from the admin dashboard.
- **Document Access:** Allow users to access documents through their corresponding QR codes.
- **Cloud Storage Integration:** Store uploaded PDF documents using Cloudinary.
- **Document Deletion:** Remove documents from the application and associated cloud storage.
- **Dashboard Statistics:** View document statistics and storage information.

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js 5 | Backend web framework |
| JavaScript (ES Modules) | Application development |
| PostgreSQL | Database/session storage |
| SQLite | Local database support |
| Cloudinary | PDF cloud storage |
| Multer | File upload handling |
| QRCode | QR code generation |
| bcrypt | Password hashing |
| Express Session | Session-based authentication |
| Helmet | HTTP security headers |
| express-rate-limit | Request rate limiting |
| Render | Application hosting |

## Application Architecture

The application follows a client-server architecture.

### Frontend
The frontend provides the user interface for administrator authentication, document uploads, document management, and document access.

### Backend
The Express.js server handles:
- HTTP requests and responses.
- Authentication and session management.
- PDF upload processing.
- QR code generation.
- Database operations.
- Cloud storage integration.
- Document deletion.

### Storage
Uploaded PDF documents are stored using Cloudinary, while application data and session information are managed through the configured database and session-storage components.

## Project Structure

```text
PdfQrManager/
│
├── private/              # Private application resources
│
├── public/               # Public frontend assets
│
├── server/
│   └── server.js         # Express application entry point
│
├── sample.pdf            # Sample PDF document
│
├── package.json          # Dependencies and scripts
├── package-lock.json     # Dependency lock file
└── .gitignore
```

## Getting Started

### Prerequisites

Ensure you have the following installed:

- Node.js (LTS recommended)
- npm
- Git
- A Cloudinary account
- A configured database for your application environment

### 1. Clone the repository

```bash
git clone https://github.com/olapaylink-dev/PdfQrManager.git
```

### 2. Navigate into the project

```bash
cd PdfQrManager
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the project root and configure the required application credentials.

Example configuration (adjust the variable names to match the application source code):

```env
PORT=5000
NODE_ENV=development

SESSION_SECRET=your_secure_session_secret

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

DATABASE_URL=your_database_connection_string
```

**Important:** Never commit your `.env` file or expose database credentials, API keys, or session secrets in a public repository.

### 5. Start the application

For development:

```bash
npm run dev
```

For production:

```bash
npm start
```

The application will run on the configured port.

## Security Considerations

Security is an important part of the application.

The project incorporates:

- Password hashing with bcrypt.
- Session-based authentication.
- HTTP security headers through Helmet.
- Rate limiting to help protect against excessive requests.
- Environment-based configuration for sensitive credentials.
- Server-side file upload handling.

## Deployment

The application is deployed using Render.

Deployment involves:

1. Connecting the GitHub repository to Render.
2. Configuring the Node.js environment.
3. Setting the required environment variables.
4. Configuring the database and cloud storage credentials.
5. Deploying the application.
6. Verifying authentication, PDF uploads, QR code generation, and document access.

## Engineering Challenges

Some of the important engineering challenges addressed during development include:

- Integrating PDF uploads with external cloud storage.
- Managing document records and their associated QR codes.
- Implementing secure administrator authentication.
- Handling file uploads and deletion across application storage and the database.
- Managing production deployment configurations.
- Investigating cloud storage file-size restrictions.

## Future Improvements

Potential improvements include:

- Support for additional document formats.
- Document categorization and advanced search.
- Role-based access control.
- Document download analytics.
- QR code expiration and access control.
- Improved upload progress indicators.
- Automated testing and CI/CD integration.

## Author

**Mustapha Yusuf**

Full-Stack Software Developer

GitHub: https://github.com/olapaylink-dev

---

*PdfQrManager — Simplifying document management and access through QR codes.*
