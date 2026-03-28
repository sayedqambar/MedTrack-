# Medicine Reminder Application - Spring Boot

A comprehensive Spring Boot web application for managing medicine reminders with dosage validation and safety alerts.

## Features

- ✅ User Registration & Authentication (JWT-based)
- ✅ Medicine Management (CRUD operations)
- ✅ Dosage Validation with Safety Warnings
- ✅ Automated Reminder System (Scheduled Tasks)
- ✅ High-Risk Medicine Detection
- ✅ Educational Safety Information
- ✅ Role-Based Access Control (Patient, Caregiver, Admin)

## Technology Stack

- **Backend**: Spring Boot 3.2.0
- **Database**: MySQL 8.0+
- **Security**: Spring Security with JWT
- **Build Tool**: Maven
- **Java Version**: 17

## Prerequisites

- Java JDK 17 or higher
- Maven 3.6+
- MySQL 8.0+ installed and running
- Configure MySQL credentials in `application.properties` or environment variables

## Database Setup

1. Ensure MySQL is running on `localhost:3306`
2. The application will automatically create the database `MedicineFactroy` on first run
3. Tables will be created automatically via Hibernate DDL

### Manual Database Creation (Optional)

```sql
CREATE DATABASE IF NOT EXISTS MedicineFactroy;
USE MedicineFactroy;
```

## Configuration

Update `src/main/resources/application.properties` if needed:

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/MedicineFactroy
spring.datasource.username=root
spring.datasource.password=Sayed@786
```

## Running the Application

### Using Maven

```bash
mvn clean install
mvn spring-boot:run
```

### Using IDE

1. Import the project as a Maven project
2. Run `MedicineReminderApplication.java`

The application will start on `http://localhost:8080/api`

## API Endpoints

### Authentication

- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login and get JWT token

### Medicines

- `GET /api/medicines` - Get all medicines for logged-in user
- `GET /api/medicines/active` - Get active medicines
- `GET /api/medicines/high-risk` - Get high-risk medicines
- `GET /api/medicines/{id}` - Get medicine by ID
- `POST /api/medicines` - Add a new medicine
- `PUT /api/medicines/{id}` - Update a medicine
- `DELETE /api/medicines/{id}` - Delete a medicine

### Reminders

- `GET /api/reminders/upcoming?hours=1` - Get upcoming reminders

### Disclaimer

- `GET /api/disclaimer` - Get medical disclaimer

## API Usage Examples

### Register User

```bash
POST /api/auth/register
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "password123",
  "age": 65,
  "role": "PATIENT"
}
```

### Login

```bash
POST /api/auth/login
Content-Type: application/json

{
  "username": "john_doe",
  "password": "password123"
}
```

Response:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "type": "Bearer",
  "userId": 1,
  "username": "john_doe",
  "email": "john@example.com",
  "role": "PATIENT"
}
```

### Add Medicine (Requires Authentication)

```bash
POST /api/medicines
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Aspirin",
  "dosage": 100.0,
  "dosageUnit": "mg",
  "frequency": "Once daily",
  "startDate": "2026-01-28",
  "endDate": "2026-02-28",
  "reminderTimes": ["09:00", "21:00"],
  "safeDosageMin": 75.0,
  "safeDosageMax": 325.0,
  "sideEffects": "May cause stomach irritation"
}
```

## Security

- Passwords are encrypted using BCrypt
- JWT tokens expire after 24 hours
- All endpoints except `/auth/**` and `/disclaimer` require authentication
- Include JWT token in Authorization header: `Bearer <token>`

## Reminder System

The application runs a scheduled task every minute to check for medicine reminders. Reminders are logged to the console. In a production environment, you would integrate with:
- Browser push notifications
- Email notifications
- SMS notifications
- Mobile app push notifications

## Dosage Validation

The system automatically validates medicine dosages against safe ranges:
- **Below Minimum**: Warning shown, marked as high-risk
- **Above Maximum**: Danger alert shown, marked as high-risk, requires confirmation
- **Within Range**: Safe dosage confirmation shown

## Database Schema

### Users Table
- user_id (Primary Key)
- username (Unique)
- email (Unique)
- password (Encrypted)
- age
- role (PATIENT, CAREGIVER, ADMIN)
- created_at

### Medicines Table
- medicine_id (Primary Key)
- user_id (Foreign Key)
- name
- dosage
- dosage_unit
- frequency
- start_date
- end_date
- safe_dosage_min
- safe_dosage_max
- side_effects
- is_high_risk
- requires_confirmation
- created_at
- updated_at

### Medicine_Times Table (Collection)
- medicine_id (Foreign Key)
- reminder_time

## Project Structure

```
src/
├── main/
│   ├── java/com/medtrack/
│   │   ├── controller/      # REST Controllers
│   │   ├── service/          # Business Logic
│   │   ├── repository/       # Data Access Layer
│   │   ├── entity/           # JPA Entities
│   │   ├── dto/              # Data Transfer Objects
│   │   ├── security/         # Security Configuration
│   │   ├── exception/        # Exception Handlers
│   │   └── util/             # Utility Classes
│   └── resources/
│       └── application.properties
└── test/
```

## Testing

Run tests with:
```bash
mvn test
```

## Important Notes

⚠️ **Medical Disclaimer**: This application is for educational purposes only. It does not replace professional medical advice. Always consult healthcare professionals for medical decisions.

## License

This project is created for educational purposes.

## Support

For issues or questions, please refer to the SRS document or contact the development team.
