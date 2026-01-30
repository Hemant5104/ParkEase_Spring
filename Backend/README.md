# ParkEase Backend

Spring Boot backend API for the ParkEase Parking Management System (MongoDB).

## Prerequisites

- Java 17 or higher
- Maven 3.6+
- MongoDB 6.x running locally (default: `mongodb://localhost:27017`)

## Setup

1. **Configuration**

   Application properties are in `src/main/resources/application.properties`. Example:
   ```properties
   spring.data.mongodb.uri=mongodb://localhost:27017/parkease
   server.port=5000
   jwt.secret=change-me
   ```

   Optionally, use `Backend/.env` to store secrets and map them via your config.

2. **Run the Application**
   ```bash
   mvn spring-boot:run
   ```

   The server starts at `http://localhost:5000`.

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login and get JWT token

### Parking Slots
- `GET /api/slots` - Get all parking slots
- `GET /api/slots/available` - Get available slots
- `GET /api/slots/{id}` - Get slot by ID
- `GET /api/slots/statistics` - Get slot statistics
- `POST /api/slots` - Create new slot (Admin only)
- `PUT /api/slots/{id}` - Update slot (Admin only)
- `DELETE /api/slots/{id}` - Delete slot (Admin only)
- `PATCH /api/admin/slots/{id}/status` - Update slot status (AVAILABLE, OCCUPIED, RESERVED, MAINTENANCE)
- `DELETE /api/admin/slots/{id}` - Delete slot with safety checks (no active bookings)

### Bookings
- `GET /api/bookings/my-bookings` - Get current user's bookings
- `GET /api/bookings/{id}` - Get booking by ID
- `POST /api/bookings` - Create new booking
- `POST /api/bookings/{id}/cancel` - Cancel booking

### Admin
- `GET /api/admin/slots` - Get slots with booking info
- `POST /api/admin/slots` - Add slot (expects `{slotNumber, available}`)
- `POST /api/admin/slots/bookings/{bookingId}/cancel` - Admin cancel booking
- `POST /api/admin/slots/sync-status` - Sync slot statuses based on bookings

## Project Structure

```
src/main/java/com/parkease/
├── config/          # Configuration classes
├── controller/      # REST controllers
├── dto/             # Data Transfer Objects
├── exception/       # Exception handlers
├── model/           # Entity classes
├── repository/      # JPA repositories
├── security/        # JWT and security classes
└── service/         # Business logic
```

## Technologies

- Spring Boot 3.2
- Spring Security (JWT)
- Spring Data MongoDB
- MongoDB
- Lombok
- Maven
