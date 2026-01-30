package com.parkease.controller;

import com.parkease.dto.BookingRequest;
import com.parkease.dto.BookingResponse;
import com.parkease.model.Booking;
import com.parkease.model.BookingStatus;
import com.parkease.service.BookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<BookingResponse>> getAllBookings() {
        List<BookingResponse> response = bookingService.findAll().stream()
                .map(BookingResponse::fromBooking)
                .collect(Collectors.toList());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/my-bookings")
    public ResponseEntity<Map<String, Object>> getMyBookings(@AuthenticationPrincipal UserDetails userDetails) {
        List<Booking> bookings = bookingService.findByUserEmail(userDetails.getUsername());
        List<BookingResponse> bookingResponses = bookings.stream()
                .map(BookingResponse::fromBooking)
                .collect(Collectors.toList());
        
        Map<String, Object> response = new HashMap<>();
        response.put("bookings", bookingResponses);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<BookingResponse> getBookingById(@PathVariable String id) {
        return bookingService.findById(id)
                .map(booking -> ResponseEntity.ok(BookingResponse.fromBooking(booking)))
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<BookingResponse> createBooking(
            @Valid @RequestBody BookingRequest request,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        Booking booking = bookingService.createBooking(request, userDetails.getUsername());
        return ResponseEntity.ok(BookingResponse.fromBooking(booking));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<BookingResponse> cancelBooking(
            @PathVariable String id,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        Booking booking = bookingService.cancelBooking(id, userDetails.getUsername());
        return ResponseEntity.ok(BookingResponse.fromBooking(booking));
    }

    @GetMapping("/statistics")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Long>> getBookingStatistics() {
        Map<String, Long> stats = new HashMap<>();
        stats.put("pending", bookingService.countByStatus(BookingStatus.PENDING));
        stats.put("confirmed", bookingService.countByStatus(BookingStatus.CONFIRMED));
        stats.put("active", bookingService.countByStatus(BookingStatus.ACTIVE));
        stats.put("completed", bookingService.countByStatus(BookingStatus.COMPLETED));
        stats.put("cancelled", bookingService.countByStatus(BookingStatus.CANCELLED));
        return ResponseEntity.ok(stats);
    }
}
