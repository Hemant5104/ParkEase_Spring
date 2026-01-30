package com.parkease.service;

import com.parkease.dto.BookingRequest;
import com.parkease.model.*;
import com.parkease.repository.BookingRepository;
import com.parkease.repository.ParkingSlotRepository;
import com.parkease.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.ArrayList;
import org.bson.Document;

@Service
@RequiredArgsConstructor
@Slf4j
public class BookingService {

    private final BookingRepository bookingRepository;
    private final ParkingSlotRepository parkingSlotRepository;
    private final UserRepository userRepository;
    private final MongoTemplate mongoTemplate;
    
    private static final List<BookingStatus> ACTIVE_STATUSES = Arrays.asList(
            BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.ACTIVE
    );

    public List<Booking> findAll() {
        try {
            return bookingRepository.findAll();
        } catch (Exception e) {
            log.error("Error fetching all bookings, trying safe method: {}", e.getMessage());
            return findAllSafe();
        }
    }
    
    /**
     * Safe method to fetch all bookings, skipping any with corrupted references
     */
    private List<Booking> findAllSafe() {
        List<Booking> result = new ArrayList<>();
        List<Document> docs = mongoTemplate.findAll(Document.class, "bookings");
        
        for (Document doc : docs) {
            try {
                String id = doc.getObjectId("_id").toString();
                Optional<Booking> booking = bookingRepository.findById(id);
                booking.ifPresent(result::add);
            } catch (Exception e) {
                log.warn("Skipping corrupted booking document: {}", e.getMessage());
            }
        }
        return result;
    }

    public Optional<Booking> findById(String id) {
        return bookingRepository.findById(id);
    }

    public List<Booking> findByUser(User user) {
        return bookingRepository.findByUserOrderByCreatedAtDesc(user);
    }

    public List<Booking> findByUserEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return findByUser(user);
    }

    @Transactional
    public Booking createBooking(BookingRequest request, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));

        ParkingSlot slot = parkingSlotRepository.findById(request.getSlotId())
                .orElseThrow(() -> new RuntimeException("Parking slot not found"));

        // Disallow booking when slot is under maintenance
        if (slot.getStatus() == SlotStatus.MAINTENANCE) {
            throw new RuntimeException("Slot is under maintenance");
        }

        // Check if slot is already reserved/occupied
        if (slot.getStatus() == SlotStatus.OCCUPIED || slot.getStatus() == SlotStatus.RESERVED) {
            // Check if there are any active bookings for this slot
            List<Booking> activeBookings = bookingRepository.findByParkingSlotAndStatusIn(slot, ACTIVE_STATUSES);
            if (!activeBookings.isEmpty()) {
                throw new RuntimeException("Slot is already booked");
            }
        }

        // Check for conflicting bookings (time overlap)
        List<Booking> conflicts = bookingRepository.findByParkingSlotAndStatusInAndStartTimeLessThanEqualAndEndTimeGreaterThanEqual(
                slot, ACTIVE_STATUSES, request.getEndTime(), request.getStartTime()
        );

        if (!conflicts.isEmpty()) {
            throw new RuntimeException("Slot is not available for the selected time period");
        }

        // Calculate total amount
        long hours = Duration.between(request.getStartTime(), request.getEndTime()).toHours();
        if (hours < 1) hours = 1;
        Double totalAmount = hours * (slot.getHourlyRate() != null ? slot.getHourlyRate() : 10.0);

        Booking booking = Booking.builder()
                .user(user)
                .parkingSlot(slot)
                .vehicleNumber(request.getVehicleNumber())
                .vehicleType(request.getVehicleType())
                .startTime(request.getStartTime())
                .endTime(request.getEndTime())
                .status(BookingStatus.CONFIRMED)
                .totalAmount(totalAmount)
                .build();

        Booking savedBooking = bookingRepository.save(booking);
        
        // Update slot status to RESERVED when booking is created (unless maintenance)
        if (slot.getStatus() != SlotStatus.MAINTENANCE) {
            slot.setStatus(SlotStatus.RESERVED);
            parkingSlotRepository.save(slot);
        }

        return savedBooking;
    }

    @Transactional
    public Booking cancelBooking(String bookingId, String userEmail) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new RuntimeException("Booking not found"));

        if (!booking.getUser().getEmail().equals(userEmail)) {
            throw new RuntimeException("Unauthorized to cancel this booking");
        }

        if (booking.getStatus() == BookingStatus.COMPLETED || 
            booking.getStatus() == BookingStatus.CANCELLED) {
            throw new RuntimeException("Cannot cancel this booking");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        Booking cancelledBooking = bookingRepository.save(booking);
        
        // Update slot status back to AVAILABLE when booking is cancelled
        updateSlotStatusAfterBookingChange(booking.getParkingSlot());

        return cancelledBooking;
    }
    
    /**
     * Admin can cancel any booking
     */
    @Transactional
    public Booking adminCancelBooking(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new RuntimeException("Booking not found"));

        if (booking.getStatus() == BookingStatus.COMPLETED || 
            booking.getStatus() == BookingStatus.CANCELLED) {
            throw new RuntimeException("Cannot cancel this booking");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        Booking cancelledBooking = bookingRepository.save(booking);
        
        // Update slot status
        updateSlotStatusAfterBookingChange(booking.getParkingSlot());

        return cancelledBooking;
    }
    
    /**
     * Update slot status after a booking is cancelled or completed
     */
    private void updateSlotStatusAfterBookingChange(ParkingSlot slot) {
        if (slot != null) {
            // Check if there are other active bookings for this slot
            List<Booking> otherActiveBookings = bookingRepository.findByParkingSlotAndStatusIn(slot, ACTIVE_STATUSES);
            // If no other active bookings, set slot to available
            if (otherActiveBookings.isEmpty()) {
                slot.setStatus(SlotStatus.AVAILABLE);
                parkingSlotRepository.save(slot);
            }
        }
    }

    public long countByStatus(BookingStatus status) {
        return bookingRepository.countByStatus(status);
    }
    
    /**
     * Find all active bookings for a specific slot (by status, regardless of time)
     */
    public List<Booking> findActiveBookingsForSlot(String slotId) {
        ParkingSlot slot = parkingSlotRepository.findById(slotId).orElse(null);
        if (slot == null) return List.of();
        return bookingRepository.findByParkingSlotAndStatusIn(slot, ACTIVE_STATUSES);
    }
    
    /**
     * Check if a slot has any active booking (by status, regardless of time)
     */
    public boolean isSlotBooked(String slotId) {
        ParkingSlot slot = parkingSlotRepository.findById(slotId).orElse(null);
        if (slot == null) return false;
        List<Booking> activeBookings = bookingRepository.findByParkingSlotAndStatusIn(slot, ACTIVE_STATUSES);
        return !activeBookings.isEmpty();
    }
    
    /**
     * Get the active booking for a slot if any (by status, regardless of time)
     */
    public Optional<Booking> getActiveBookingForSlot(String slotId) {
        ParkingSlot slot = parkingSlotRepository.findById(slotId).orElse(null);
        if (slot == null) return Optional.empty();
        List<Booking> activeBookings = bookingRepository.findByParkingSlotAndStatusIn(slot, ACTIVE_STATUSES);
        return activeBookings.isEmpty() ? Optional.empty() : Optional.of(activeBookings.get(0));
    }
    
    /**
     * Check if a slot is currently booked (within booking time range)
     */
    public boolean isSlotCurrentlyBooked(String slotId) {
        ParkingSlot slot = parkingSlotRepository.findById(slotId).orElse(null);
        if (slot == null) return false;
        LocalDateTime now = LocalDateTime.now();
        List<Booking> currentBookings = bookingRepository.findByParkingSlotAndStatusInAndStartTimeLessThanEqualAndEndTimeGreaterThanEqual(
                slot, ACTIVE_STATUSES, now, now
        );
        return !currentBookings.isEmpty();
    }
    
    /**
     * Get the current booking for a slot if any (within booking time range)
     */
    public Optional<Booking> getCurrentBookingForSlot(String slotId) {
        ParkingSlot slot = parkingSlotRepository.findById(slotId).orElse(null);
        if (slot == null) return Optional.empty();
        LocalDateTime now = LocalDateTime.now();
        List<Booking> currentBookings = bookingRepository.findByParkingSlotAndStatusInAndStartTimeLessThanEqualAndEndTimeGreaterThanEqual(
                slot, ACTIVE_STATUSES, now, now
        );
        return currentBookings.isEmpty() ? Optional.empty() : Optional.of(currentBookings.get(0));
    }
    
    /**
     * Scheduled task to expire old bookings and update slot status
     * Runs every minute
     */
    @Scheduled(fixedRate = 60000)
    @Transactional
    public void expireOldBookings() {
        LocalDateTime now = LocalDateTime.now();
        log.debug("Checking for expired bookings at UTC time: {}", now);
        
        List<Booking> expiredBookings = bookingRepository.findExpiredBookings(now, ACTIVE_STATUSES);
        
        for (Booking booking : expiredBookings) {
            log.info("Expiring booking {} - endTime: {} < now: {}", 
                    booking.getId(), booking.getEndTime(), now);
            booking.setStatus(BookingStatus.COMPLETED);
            bookingRepository.save(booking);
            
            // Update slot status
            ParkingSlot slot = booking.getParkingSlot();
            if (slot != null) {
                // Check if there are other active bookings for this slot
                List<Booking> otherActiveBookings = bookingRepository.findByParkingSlotAndStatusIn(slot, ACTIVE_STATUSES);
                if (otherActiveBookings.isEmpty()) {
                    slot.setStatus(SlotStatus.AVAILABLE);
                    parkingSlotRepository.save(slot);
                    log.info("Expired booking {} and set slot {} to AVAILABLE", booking.getId(), slot.getSlotNumber());
                }
            }
        }
        
        if (!expiredBookings.isEmpty()) {
            log.info("Expired {} bookings", expiredBookings.size());
        }
    }
    
    /**
     * Manually sync all slot statuses based on active bookings
     */
    @Transactional
    public void syncAllSlotStatuses() {
        List<ParkingSlot> allSlots = parkingSlotRepository.findAll();
        
        for (ParkingSlot slot : allSlots) {
            List<Booking> activeBookings = bookingRepository.findByParkingSlotAndStatusIn(slot, ACTIVE_STATUSES);
            
            if (!activeBookings.isEmpty()) {
                // There are active bookings, slot should be RESERVED
                if (slot.getStatus() != SlotStatus.RESERVED && slot.getStatus() != SlotStatus.OCCUPIED) {
                    slot.setStatus(SlotStatus.RESERVED);
                    parkingSlotRepository.save(slot);
                }
            } else {
                // No active bookings, slot should be AVAILABLE (unless MAINTENANCE)
                if (slot.getStatus() == SlotStatus.RESERVED) {
                    slot.setStatus(SlotStatus.AVAILABLE);
                    parkingSlotRepository.save(slot);
                }
            }
        }
    }
}
