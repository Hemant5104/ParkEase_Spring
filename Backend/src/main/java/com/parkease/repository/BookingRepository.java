package com.parkease.repository;

import com.parkease.model.Booking;
import com.parkease.model.BookingStatus;
import com.parkease.model.ParkingSlot;
import com.parkease.model.User;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface BookingRepository extends MongoRepository<Booking, String> {
    
    List<Booking> findByUser(User user);
    
    List<Booking> findByUserOrderByCreatedAtDesc(User user);
    
    List<Booking> findByParkingSlot(ParkingSlot parkingSlot);
    
    List<Booking> findByStatus(BookingStatus status);
    
    // Find conflicting bookings for a slot with time overlap
    List<Booking> findByParkingSlotAndStatusInAndStartTimeLessThanEqualAndEndTimeGreaterThanEqual(
            ParkingSlot parkingSlot,
            List<BookingStatus> statuses,
            LocalDateTime endTime,
            LocalDateTime startTime
    );
    
    List<Booking> findByUserAndStatusOrderByStartTimeDesc(User user, BookingStatus status);
    
    long countByStatus(BookingStatus status);
    
    // Find all active bookings for a slot by status (regardless of time)
    List<Booking> findByParkingSlotAndStatusIn(ParkingSlot parkingSlot, List<BookingStatus> statuses);
    
    // Find expired bookings (endTime has passed but status is still active)
    @Query("{ 'endTime': { $lt: ?0 }, 'status': { $in: ?1 } }")
    List<Booking> findExpiredBookings(LocalDateTime now, List<BookingStatus> statuses);
}
