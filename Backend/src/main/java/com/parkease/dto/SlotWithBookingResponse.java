package com.parkease.dto;

import com.parkease.model.ParkingSlot;
import com.parkease.model.SlotStatus;
import com.parkease.model.SlotType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class SlotWithBookingResponse {
    private String id;
    private String slotNumber;
    private SlotType slotType;
    private SlotStatus status;
    private String floor;
    private String section;
    private Double hourlyRate;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    
    // Booking information
    private boolean currentlyBooked;
    private BookingInfo currentBooking;
    
    @Data
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class BookingInfo {
        private String bookingId;
        private String userName;
        private String userEmail;
        private String vehicleNumber;
        private String vehicleType;
        private LocalDateTime startTime;
        private LocalDateTime endTime;
        private String status;
    }
    
    public static SlotWithBookingResponse fromSlot(ParkingSlot slot) {
        return SlotWithBookingResponse.builder()
                .id(slot.getId())
                .slotNumber(slot.getSlotNumber())
                .slotType(slot.getSlotType())
                .status(slot.getStatus())
                .floor(slot.getFloor())
                .section(slot.getSection())
                .hourlyRate(slot.getHourlyRate())
                .createdAt(slot.getCreatedAt())
                .updatedAt(slot.getUpdatedAt())
                .currentlyBooked(false)
                .currentBooking(null)
                .build();
    }
}
