package com.parkease.controller;

import com.parkease.dto.SlotWithBookingResponse;
import com.parkease.model.Booking;
import com.parkease.model.ParkingSlot;
import com.parkease.model.SlotStatus;
import com.parkease.model.SlotType;
import com.parkease.service.BookingService;
import com.parkease.service.ParkingSlotService;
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
@RequestMapping("/api/slots")
@RequiredArgsConstructor
public class ParkingSlotController {

    private final ParkingSlotService parkingSlotService;
    private final BookingService bookingService;

    @GetMapping
    public ResponseEntity<List<SlotWithBookingResponse>> getAllSlots() {
        List<ParkingSlot> slots = parkingSlotService.findAll();
        List<SlotWithBookingResponse> response = slots.stream()
                .map(this::mapSlotWithBooking)
                .collect(Collectors.toList());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<SlotWithBookingResponse> getSlotById(@PathVariable String id) {
        return parkingSlotService.findById(id)
                .map(slot -> ResponseEntity.ok(mapSlotWithBooking(slot)))
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/available")
    public ResponseEntity<List<SlotWithBookingResponse>> getAvailableSlots() {
        List<ParkingSlot> slots = parkingSlotService.findAvailableSlots();
        List<SlotWithBookingResponse> response = slots.stream()
                .map(this::mapSlotWithBooking)
                .collect(Collectors.toList());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/available/{type}")
    public ResponseEntity<List<SlotWithBookingResponse>> getAvailableByType(@PathVariable SlotType type) {
        List<ParkingSlot> slots = parkingSlotService.findAvailableByType(type);
        List<SlotWithBookingResponse> response = slots.stream()
                .map(this::mapSlotWithBooking)
                .collect(Collectors.toList());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/statistics")
    public ResponseEntity<Map<String, Long>> getSlotStatistics() {
        Map<String, Long> stats = new HashMap<>();
        stats.put("available", parkingSlotService.countByStatus(SlotStatus.AVAILABLE));
        stats.put("occupied", parkingSlotService.countByStatus(SlotStatus.OCCUPIED));
        stats.put("reserved", parkingSlotService.countByStatus(SlotStatus.RESERVED));
        stats.put("maintenance", parkingSlotService.countByStatus(SlotStatus.MAINTENANCE));
        return ResponseEntity.ok(stats);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ParkingSlot> createSlot(@RequestBody ParkingSlot slot) {
        return ResponseEntity.ok(parkingSlotService.save(slot));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ParkingSlot> updateSlot(@PathVariable String id, @RequestBody ParkingSlot slot) {
        return parkingSlotService.findById(id)
                .map(existingSlot -> {
                    slot.setId(id);
                    return ResponseEntity.ok(parkingSlotService.save(slot));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ParkingSlot> updateSlotStatus(@PathVariable String id, @RequestParam SlotStatus status) {
        return ResponseEntity.ok(parkingSlotService.updateStatus(id, status));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteSlot(@PathVariable String id) {
        parkingSlotService.deleteById(id);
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
            
            // Update response status to reflect booking
            response.setStatus(SlotStatus.RESERVED);
        } else {
            response.setCurrentlyBooked(false);
            // If no active booking but status is RESERVED, it should be AVAILABLE
            if (slot.getStatus() == SlotStatus.RESERVED) {
                response.setStatus(SlotStatus.AVAILABLE);
            }
        }
        
        return response;
    }
}
