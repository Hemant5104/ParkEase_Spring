package com.parkease.controller;

import com.parkease.dto.BookingResponse;
import com.parkease.dto.SlotWithBookingResponse;
import com.parkease.model.Booking;
import com.parkease.model.BookingStatus;
import com.parkease.model.ParkingSlot;
import com.parkease.model.SlotStatus;
import com.parkease.model.User;
import com.parkease.service.BookingService;
import com.parkease.service.ParkingSlotService;
import com.parkease.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminController {

    private final UserService userService;
    private final ParkingSlotService parkingSlotService;
    private final BookingService bookingService;

    @GetMapping("/users")
    public ResponseEntity<List<User>> getAllUsers() {
        return ResponseEntity.ok(userService.findAll());
    }

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> getDashboardStats() {
        Map<String, Object> stats = new HashMap<>();

        // Slot statistics - count based on actual bookings
        List<ParkingSlot> allSlots = parkingSlotService.findAll();
        long totalSlots = allSlots.size();
        long bookedSlots = 0;
        long availableSlots = 0;
        long maintenanceSlots = 0;
        
        for (ParkingSlot slot : allSlots) {
            if (slot.getStatus() == SlotStatus.MAINTENANCE) {
                maintenanceSlots++;
            } else if (bookingService.isSlotBooked(slot.getId())) {
                bookedSlots++;
            } else {
                availableSlots++;
            }
        }
        
        Map<String, Long> slotStats = new HashMap<>();
        slotStats.put("total", totalSlots);
        slotStats.put("available", availableSlots);
        slotStats.put("occupied", bookedSlots);
        slotStats.put("reserved", 0L); // Reserved is counted with occupied
        slotStats.put("maintenance", maintenanceSlots);
        stats.put("slots", slotStats);

        // Booking statistics
        Map<String, Long> bookingStats = new HashMap<>();
        long totalBookings = bookingService.findAll().size();
        bookingStats.put("total", totalBookings);
        bookingStats.put("pending", bookingService.countByStatus(BookingStatus.PENDING));
        bookingStats.put("confirmed", bookingService.countByStatus(BookingStatus.CONFIRMED));
        bookingStats.put("active", bookingService.countByStatus(BookingStatus.ACTIVE));
        bookingStats.put("completed", bookingService.countByStatus(BookingStatus.COMPLETED));
        bookingStats.put("cancelled", bookingService.countByStatus(BookingStatus.CANCELLED));
        stats.put("bookings", bookingStats);

        // User count
        stats.put("totalUsers", userService.findAll().size());

        return ResponseEntity.ok(stats);
    }

    @GetMapping("/slots-with-bookings")
    public ResponseEntity<List<SlotWithBookingResponse>> getAllSlotsWithBookings() {
        List<ParkingSlot> slots = parkingSlotService.findAll();
        List<SlotWithBookingResponse> response = slots.stream()
                .map(this::mapSlotWithBooking)
                .collect(Collectors.toList());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/all-bookings")
    public ResponseEntity<List<BookingResponse>> getAllBookingsWithDetails() {
        List<Booking> bookings = bookingService.findAll();
        List<BookingResponse> response = bookings.stream()
                .map(BookingResponse::fromBooking)
                .collect(Collectors.toList());
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/users/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable String id) {
        userService.deleteById(id);
        return ResponseEntity.noContent().build();
    }
    
    /**
     * Helper method to map a slot with its current booking info
     */
    private SlotWithBookingResponse mapSlotWithBooking(ParkingSlot slot) {
        SlotWithBookingResponse response = SlotWithBookingResponse.fromSlot(slot);
        
        // Get active booking for this slot (by status, regardless of time)
        Optional<Booking> activeBooking = bookingService.getActiveBookingForSlot(slot.getId());
        
        if (activeBooking.isPresent()) {
            Booking booking = activeBooking.get();
            response.setCurrentlyBooked(true);
            response.setCurrentBooking(SlotWithBookingResponse.BookingInfo.builder()
                    .bookingId(booking.getId())
                    .userName(booking.getUser() != null ? booking.getUser().getName() : null)
                    .userEmail(booking.getUser() != null ? booking.getUser().getEmail() : null)
                    .vehicleNumber(booking.getVehicleNumber())
                    .vehicleType(booking.getVehicleType())
                    .startTime(booking.getStartTime())
                    .endTime(booking.getEndTime())
                    .status(booking.getStatus() != null ? booking.getStatus().name() : null)
                    .build());
            response.setStatus(SlotStatus.RESERVED);
        } else {
            response.setCurrentlyBooked(false);
            if (slot.getStatus() == SlotStatus.RESERVED) {
                response.setStatus(SlotStatus.AVAILABLE);
            }
        }
        
        return response;
    }
}
