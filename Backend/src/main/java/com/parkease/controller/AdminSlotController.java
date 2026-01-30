package com.parkease.controller;

import com.parkease.dto.BookingResponse;
import com.parkease.dto.SlotWithBookingResponse;
import com.parkease.model.*;
import com.parkease.service.BookingService;
import com.parkease.service.ParkingSlotService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Admin controller for managing parking slots and bookings
 */
@RestController
@RequestMapping("/api/admin/slots")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Slf4j
public class AdminSlotController {

    private final ParkingSlotService parkingSlotService;
    private final BookingService bookingService;

    /**
     * Get all slots with their booking information
     */
    @GetMapping
    public ResponseEntity<List<SlotWithBookingResponse>> getAllSlotsWithBookings() {
        List<ParkingSlot> slots = parkingSlotService.findAll();
        List<SlotWithBookingResponse> response = slots.stream()
                .map(this::mapSlotWithBooking)
                .collect(Collectors.toList());
        return ResponseEntity.ok(response);
    }

    /**
     * Get a single slot with booking info
     */
    @GetMapping("/{id}")
    public ResponseEntity<SlotWithBookingResponse> getSlotById(@PathVariable String id) {
        return parkingSlotService.findById(id)
                .map(slot -> ResponseEntity.ok(mapSlotWithBooking(slot)))
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * Create a new parking slot
     */
    @PostMapping
    public ResponseEntity<?> createSlot(@RequestBody Map<String, Object> request) {
        try {
            String slotNumber = (String) request.get("slotNumber");
            if (slotNumber == null || slotNumber.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Slot number is required"));
            }
            
            // Check if slot already exists
            if (parkingSlotService.findBySlotNumber(slotNumber).isPresent()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Slot " + slotNumber + " already exists"));
            }
            
            ParkingSlot slot = ParkingSlot.builder()
                    .slotNumber(slotNumber.toUpperCase())
                    .status(Boolean.TRUE.equals(request.get("available")) ? SlotStatus.AVAILABLE : SlotStatus.RESERVED)
                    .slotType(SlotType.REGULAR)
                    .hourlyRate(10.0)
                    .build();
            
            // Extract section from slot number prefix (e.g., A01 -> section A)
            if (slotNumber.length() > 0) {
                String section = slotNumber.substring(0, 1).toUpperCase();
                slot.setSection(section);
                slot.setFloor("1"); // Default floor
            }
            
            ParkingSlot saved = parkingSlotService.save(slot);
            log.info("Created new parking slot: {}", saved.getSlotNumber());
            return ResponseEntity.ok(saved);
        } catch (Exception e) {
            log.error("Error creating slot: {}", e.getMessage());
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Update slot status manually
     */
    @PatchMapping("/{id}/status")
    public ResponseEntity<Map<String, Object>> updateSlotStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> request) {
        
        String statusStr = request.get("status");
        if (statusStr == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Status is required"));
        }
        
        SlotStatus status;
        try {
            status = SlotStatus.valueOf(statusStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid status. Valid values: AVAILABLE, OCCUPIED, RESERVED, MAINTENANCE"));
        }
        
        ParkingSlot slot = parkingSlotService.findById(id)
                .orElse(null);
        
        if (slot == null) {
            return ResponseEntity.notFound().build();
        }
        
        // If setting to AVAILABLE, check for active bookings
        if (status == SlotStatus.AVAILABLE) {
            List<Booking> activeBookings = bookingService.findActiveBookingsForSlot(id);
            if (!activeBookings.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of(
                        "error", "Cannot set to AVAILABLE. Slot has active bookings.",
                        "activeBookings", activeBookings.size()
                ));
            }
        }
        
        ParkingSlot updatedSlot = parkingSlotService.updateStatus(id, status);
        
        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("slot", mapSlotWithBooking(updatedSlot));
        response.put("message", "Slot status updated to " + status);
        
        return ResponseEntity.ok(response);
    }

    /**
     * Cancel a booking (admin can cancel any booking)
     */
    @PostMapping("/bookings/{bookingId}/cancel")
    public ResponseEntity<Map<String, Object>> cancelBooking(@PathVariable String bookingId) {
        try {
            Booking cancelled = bookingService.adminCancelBooking(bookingId);
            
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("booking", BookingResponse.fromBooking(cancelled));
            response.put("message", "Booking cancelled successfully");
            
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Sync all slot statuses based on active bookings
     */
    @PostMapping("/sync-status")
    public ResponseEntity<Map<String, Object>> syncSlotStatuses() {
        bookingService.syncAllSlotStatuses();
        
        // Get updated stats
        long available = parkingSlotService.countByStatus(SlotStatus.AVAILABLE);
        long occupied = parkingSlotService.countByStatus(SlotStatus.OCCUPIED);
        long reserved = parkingSlotService.countByStatus(SlotStatus.RESERVED);
        long maintenance = parkingSlotService.countByStatus(SlotStatus.MAINTENANCE);
        
        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("message", "Slot statuses synchronized");
        response.put("stats", Map.of(
                "available", available,
                "occupied", occupied,
                "reserved", reserved,
                "maintenance", maintenance
        ));
        
        return ResponseEntity.ok(response);
    }

    /**
     * Get detailed statistics
     */
    @GetMapping("/statistics")
    public ResponseEntity<Map<String, Object>> getDetailedStatistics() {
        Map<String, Object> stats = new HashMap<>();
        
        // Slot statistics
        Map<String, Long> slotStats = new HashMap<>();
        slotStats.put("total", parkingSlotService.findAll().stream().count());
        slotStats.put("available", parkingSlotService.countByStatus(SlotStatus.AVAILABLE));
        slotStats.put("occupied", parkingSlotService.countByStatus(SlotStatus.OCCUPIED));
        slotStats.put("reserved", parkingSlotService.countByStatus(SlotStatus.RESERVED));
        slotStats.put("maintenance", parkingSlotService.countByStatus(SlotStatus.MAINTENANCE));
        stats.put("slots", slotStats);
        
        // Booking statistics
        Map<String, Long> bookingStats = new HashMap<>();
        bookingStats.put("total", bookingService.findAll().stream().count());
        bookingStats.put("pending", bookingService.countByStatus(BookingStatus.PENDING));
        bookingStats.put("confirmed", bookingService.countByStatus(BookingStatus.CONFIRMED));
        bookingStats.put("active", bookingService.countByStatus(BookingStatus.ACTIVE));
        bookingStats.put("completed", bookingService.countByStatus(BookingStatus.COMPLETED));
        bookingStats.put("cancelled", bookingService.countByStatus(BookingStatus.CANCELLED));
        stats.put("bookings", bookingStats);
        
        return ResponseEntity.ok(stats);
    }

    /**
     * Delete a parking slot
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteSlot(@PathVariable String id) {
        // Check for active bookings
        List<Booking> activeBookings = bookingService.findActiveBookingsForSlot(id);
        if (!activeBookings.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Cannot delete slot with active bookings",
                    "activeBookings", activeBookings.size()
            ));
        }
        
        parkingSlotService.deleteById(id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Slot deleted successfully"));
    }

    /**
     * Helper method to map a slot with its booking info
     */
    private SlotWithBookingResponse mapSlotWithBooking(ParkingSlot slot) {
        SlotWithBookingResponse response = SlotWithBookingResponse.fromSlot(slot);
        
        // Get active booking for this slot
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
