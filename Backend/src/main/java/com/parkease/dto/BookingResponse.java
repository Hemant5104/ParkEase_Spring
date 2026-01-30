package com.parkease.dto;

import com.parkease.model.Booking;
import com.parkease.model.BookingStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class BookingResponse {
    private String id;
    private SlotInfo slot;
    private UserInfo user;
    private String vehicleNumber;
    private String vehicleType;
    private LocalDateTime startTime;
    private LocalDateTime endTime;
    private BookingStatus status;
    private Double totalAmount;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    
    @Data
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class SlotInfo {
        private String _id;
        private String slotNumber;
        private String status;
        private String floor;
        private String section;
        private Double hourlyRate;
        private LocalDateTime updatedAt;
    }
    
    @Data
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class UserInfo {
        private String id;
        private String name;
        private String email;
        private String phone;
    }
    
    public static BookingResponse fromBooking(Booking booking) {
        SlotInfo slotInfo = null;
        if (booking.getParkingSlot() != null) {
            slotInfo = SlotInfo.builder()
                    ._id(booking.getParkingSlot().getId())
                    .slotNumber(booking.getParkingSlot().getSlotNumber())
                    .status(booking.getParkingSlot().getStatus() != null 
                            ? booking.getParkingSlot().getStatus().name().toLowerCase() 
                            : "unknown")
                    .floor(booking.getParkingSlot().getFloor())
                    .section(booking.getParkingSlot().getSection())
                    .hourlyRate(booking.getParkingSlot().getHourlyRate())
                    .updatedAt(booking.getParkingSlot().getUpdatedAt())
                    .build();
        }
        
        UserInfo userInfo = null;
        if (booking.getUser() != null) {
            userInfo = UserInfo.builder()
                    .id(booking.getUser().getId())
                    .name(booking.getUser().getName())
                    .email(booking.getUser().getEmail())
                    .phone(booking.getUser().getPhone())
                    .build();
        }
        
        return BookingResponse.builder()
                .id(booking.getId())
                .slot(slotInfo)
                .user(userInfo)
                .vehicleNumber(booking.getVehicleNumber())
                .vehicleType(booking.getVehicleType())
                .startTime(booking.getStartTime())
                .endTime(booking.getEndTime())
                .status(booking.getStatus())
                .totalAmount(booking.getTotalAmount())
                .createdAt(booking.getCreatedAt())
                .updatedAt(booking.getUpdatedAt())
                .build();
    }
}
