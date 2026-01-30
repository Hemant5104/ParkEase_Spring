const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

// Helper function to get auth token from localStorage
const getAuthToken = (): string | null => {
  return localStorage.getItem("token");
};

// Helper function to make API requests
const apiRequest = async (
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> => {
  const token = getAuthToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "An error occurred" }));
    throw new Error(error.message || "Request failed");
  }

  return response;
};

// Auth API
export const authAPI = {
  register: async (data: {
    name: string;
    email: string;
    password: string;
    vehicleNumber: string;
    vehicleType: string;
    phone: string;
  }) => {
    const response = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return response.json();
  },

  login: async (email: string, password: string) => {
    const response = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    if (data.token) {
      localStorage.setItem("token", data.token);
    }
    if (data.role) {
      localStorage.setItem("userRole", data.role);
    }
    if (data.email) {
      localStorage.setItem("userEmail", data.email);
    }
    if (data.name) {
      localStorage.setItem("userName", data.name);
    }
    return data;
  },

  logout: () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userRole");
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userName");
  },

  getProfile: async () => {
    const response = await apiRequest("/auth/profile");
    return response.json();
  },

  getDashboard: async () => {
    const response = await apiRequest("/auth/dashboard");
    return response.json();
  },
};

// User API
export const userAPI = {
  getProfile: async () => {
    const response = await apiRequest("/user/profile");
    return response.json();
  },

  getVehicle: async () => {
    const response = await apiRequest("/user/vehicle");
    return response.json();
  },
};

// Slot API
export const slotAPI = {
  // Normalize backend /api/slots (array of SlotResponse) to { slots: [...] }
  getAll: async () => {
    const response = await apiRequest("/slots");
    const data = await response.json();
    // If backend returns a plain array, wrap it and map fields for FE
    if (Array.isArray(data)) {
      const slots = data.map((s: any) => ({
        _id: String(s.id ?? s._id ?? ""),
        slotNumber: s.slotNumber,
        // Map backend SlotStatus enum to frontend status string
        // Include explicit maintenance state; mark reserved/occupied/currentlyBooked as occupied
        status: s.status?.toLowerCase() === "maintenance"
                ? "maintenance"
                : (s.currentlyBooked ||
                   s.status?.toLowerCase() === "occupied" ||
                   s.status?.toLowerCase() === "reserved")
                  ? "occupied"
                  : "available",
        slotType: s.slotType,
        floor: s.floor,
        section: s.section,
        hourlyRate: s.hourlyRate,
        description: s.maintenanceNotes ?? s.description ?? undefined,
        updatedAt: s.updatedAt ?? undefined,
        // Include booking info for admin panel
        currentlyBooked: s.currentlyBooked ?? false,
        currentBooking: s.currentBooking ?? null,
      }));
      return { slots };
    }
    return data;
  },
};

// Admin API
export const adminAPI = {
  // Fetch all admin slots
  getSlots: async () => {
    const response = await apiRequest("/admin/slots");
    const data = await response.json();
    // Normalize to { slots: [...] } like user list if needed
    if (Array.isArray(data)) {
      const slots = data.map((s: any) => ({
        _id: String(s.id ?? s._id ?? ""),
        slotNumber: s.slotNumber,
        status: s.available === true ? "available" : "occupied",
        description: s.maintenanceNotes ?? s.description ?? undefined,
        updatedAt: s.updatedAt ?? undefined,
      }));
      return { slots };
    }
    return data;
  },

  // Fetch all bookings (admin only)
  getAllBookings: async () => {
    const response = await apiRequest("/bookings");
    const data = await response.json();
    // Map to expected format
    if (Array.isArray(data)) {
      return data.map((b: any) => ({
        id: b.id ?? b._id ?? "",
        slot: b.slot ? {
          _id: b.slot.id ?? b.slot._id ?? "",
          slotNumber: b.slot.slotNumber ?? "",
          status: b.slot.status ?? "available",
        } : null,
        user: b.user ? {
          id: b.user.id ?? b.user._id ?? "",
          name: b.user.name ?? "",
          email: b.user.email ?? "",
        } : null,
        vehicleNumber: b.vehicleNumber ?? "",
        vehicleType: b.vehicleType ?? "",
        startTime: b.startTime ?? "",
        endTime: b.endTime ?? "",
        status: b.status ?? "",
        totalAmount: b.totalAmount ?? 0,
      }));
    }
    return [];
  },

  // Create slot via backend /api/admin/slots
  addSlot: async (data: {
    slotNumber: string;
    available: boolean;
  }) => {
    const response = await apiRequest("/admin/slots", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return response.json();
  },

  // Delete a slot
  deleteSlot: async (id: string) => {
    const response = await apiRequest(`/admin/slots/${id}`, {
      method: "DELETE",
    });
    // Some endpoints return empty body; try to parse otherwise return success
    try {
      return await response.json();
    } catch {
      return { success: response.ok };
    }
  },
};

// Event API
// Event API (no-op if backend lacks events)
export const eventAPI = {
  getAll: async () => ({ events: [] }),
  getAdvanced: async () => ({ events: [] }),
  create: async () => ({ success: false, message: "Not implemented" }),
  update: async () => ({ success: false, message: "Not implemented" }),
  delete: async () => ({ success: false, message: "Not implemented" }),
};

// Bookings API
export const bookingsAPI = {
  // Book a slot via backend /api/bookings (legacy - uses duration)
  create: async (slotId: string, durationMinutes: number, vehicleNumber?: string, vehicleType?: string) => {
    const now = new Date();
    const exit = new Date(now.getTime() + durationMinutes * 60 * 1000);
    const response = await apiRequest("/bookings", {
      method: "POST",
      body: JSON.stringify({
        slotId: slotId,
        vehicleNumber: vehicleNumber || "N/A",
        vehicleType: vehicleType || "Car",
        startTime: now.toISOString(),
        endTime: exit.toISOString(),
      }),
    });
    return response.json();
  },
  // Book a slot with specific start and end datetime
  createWithDateTime: async (slotId: string, startTime: Date, endTime: Date, vehicleNumber?: string, vehicleType?: string) => {
    const response = await apiRequest("/bookings", {
      method: "POST",
      body: JSON.stringify({
        slotId: slotId,
        vehicleNumber: vehicleNumber || "N/A",
        vehicleType: vehicleType || "Car",
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      }),
    });
    return response.json();
  },
  myList: async () => {
    const response = await apiRequest("/bookings/my-bookings");
    return response.json();
  },
  cancel: async (bookingId: string) => {
    const response = await apiRequest(`/bookings/${bookingId}/cancel`, {
      method: "POST",
    });
    return response.json();
  },
};

