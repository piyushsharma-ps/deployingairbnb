export function createInitialDatabase() {
  return {
    user: {
      id: "user-maya",
      name: "Maya Lin",
      email: "maya.lin@haven.place",
      initials: "ML",
      bio: "Architect & slow-travel enthusiast"
    },
    favorites: ["prop-1", "prop-3"],
    properties: [
      {
        id: "prop-1",
        title: "Alabaster Courtyard Villa",
        location: "Comporta, Portugal",
        country: "Portugal",
        mode: "both",
        category: "Villas",
        pricePerNight: 340,
        salePrice: 1480000,
        bedrooms: 4,
        bathrooms: 3,
        maxGuests: 8,
        sqft: 3100,
        yearBuilt: 2023,
        rating: 4.94,
        reviewCount: 2,
        amenities: ["Pool", "Garden", "Workspace", "Parking", "Pet-friendly"],
        imageUrl: "/images/villa-limestone.jpg",
        gallery: [
          "/images/villa-limestone.jpg",
          "/images/loft-scandi.jpg",
          "/images/coastal-pavilion.jpg"
        ],
        videoUrl: "/videos/tour-villa.mp4",
        videoChapters: [
          { label: "Courtyard", time: 0 },
          { label: "Colonnade", time: 1.8 },
          { label: "Reflecting Pool", time: 3.4 }
        ],
        coordinates: { x: 24, y: 58 },
        host: {
          name: "Helena Costa",
          role: "Architect & Owner",
          since: "2021",
          responseTime: "Within 1 hour"
        },
        description:
          "Set behind quiet limewashed walls, this single-story courtyard residence pairs honed travertine floors with shaded colonnades and a calm saltwater reflecting pool. Available for serene seasonal stays or private acquisition.",
        highlights: [
          "Passive solar orientation with cross-ventilation",
          "Heated saltwater courtyard pool & olive grove",
          "Turnkey architectural furnishings included for sale"
        ],
        ownerId: "seed",
        createdAt: "2026-10-12T10:00:00.000Z",
        reviews: [
          {
            id: "rev-1",
            author: "Jonas V.",
            rating: 5,
            date: "2026-10-20",
            comment: "Effortlessly peaceful. The morning light across the courtyard water is unforgettable."
          },
          {
            id: "rev-2",
            author: "Claire M.",
            rating: 4.9,
            date: "2026-11-04",
            comment: "Minimal, tactile materials everywhere and completely quiet at night."
          }
        ]
      },
      {
        id: "prop-2",
        title: "Misty Pine A-Frame",
        location: "Lillehammer, Norway",
        country: "Norway",
        mode: "rent",
        category: "Cabins",
        pricePerNight: 215,
        salePrice: null,
        bedrooms: 2,
        bathrooms: 1,
        maxGuests: 4,
        sqft: 1280,
        yearBuilt: 2022,
        rating: 4.89,
        reviewCount: 2,
        amenities: ["Fireplace", "Workspace", "Parking", "Pet-friendly"],
        imageUrl: "/images/cabin-nordic.jpg",
        gallery: [
          "/images/cabin-nordic.jpg",
          "/images/loft-scandi.jpg"
        ],
        videoUrl: "/videos/tour-cabin.mp4",
        videoChapters: [
          { label: "Forest Approach", time: 0 },
          { label: "Hearth Glow", time: 2.0 },
          { label: "Morning Mist", time: 3.6 }
        ],
        coordinates: { x: 52, y: 24 },
        host: {
          name: "Soren Lind",
          role: "Woodworker & Host",
          since: "2020",
          responseTime: "Within 2 hours"
        },
        description:
          "Crafted from untreated heartwood pine and triple-glazed floor-to-ceiling windows, this quiet sanctuary opens directly onto moss trails and birch clearings.",
        highlights: [
          "Wood-burning soapstone stove with seasoned birch",
          "Private cedar sauna tucked behind the pines",
          "Fiber internet & oak writing desk overlooking valley"
        ],
        ownerId: "seed",
        createdAt: "2026-10-15T10:00:00.000Z",
        reviews: [
          {
            id: "rev-3",
            author: "Nadia K.",
            rating: 5,
            date: "2026-11-11",
            comment: "Waking up to the mist drifting past the tall glass frame felt restorative."
          },
          {
            id: "rev-4",
            author: "Liam R.",
            rating: 4.8,
            date: "2026-11-18",
            comment: "Spotless, warm, and thoughtfully stocked kitchen."
          }
        ]
      },
      {
        id: "prop-3",
        title: "Quiet Archway Loft",
        location: "Copenhagen, Denmark",
        country: "Denmark",
        mode: "both",
        category: "Lofts",
        pricePerNight: 260,
        salePrice: 890000,
        bedrooms: 2,
        bathrooms: 2,
        maxGuests: 4,
        sqft: 1650,
        yearBuilt: 1912,
        rating: 4.96,
        reviewCount: 1,
        amenities: ["Workspace", "Garden", "EV charger"],
        imageUrl: "/images/loft-scandi.jpg",
        gallery: [
          "/images/loft-scandi.jpg",
          "/images/villa-limestone.jpg"
        ],
        videoUrl: "/videos/tour-loft.mp4",
        videoChapters: [
          { label: "Tall Windows", time: 0 },
          { label: "Living Space", time: 1.7 },
          { label: "Afternoon Light", time: 3.3 }
        ],
        coordinates: { x: 64, y: 41 },
        host: {
          name: "Freja Holm",
          role: "Interior Stylist",
          since: "2019",
          responseTime: "Within 30 mins"
        },
        description:
          "A restored heritage warehouse residence washed in soft oat lime plaster, pale Dinesen Douglas fir planks, and three soaring grid windows overlooking a leafy inner courtyard.",
        highlights: [
          "3.8m ceiling height with acoustic lime plaster",
          "Shared botanical courtyard & bike atelier",
          "Eligible for both short stays and freehold purchase"
        ],
        ownerId: "seed",
        createdAt: "2026-10-18T10:00:00.000Z",
        reviews: [
          {
            id: "rev-5",
            author: "Tomas B.",
            rating: 4.96,
            date: "2026-11-22",
            comment: "Every surface feels calm and deliberate. Best workspace I have stayed in."
          }
        ]
      },
      {
        id: "prop-4",
        title: "Horizon Glass Pavilion",
        location: "Big Sur, California",
        country: "United States",
        mode: "buy",
        category: "Homes",
        pricePerNight: null,
        salePrice: 2150000,
        bedrooms: 3,
        bathrooms: 2.5,
        maxGuests: 6,
        sqft: 2450,
        yearBuilt: 2024,
        rating: 4.92,
        reviewCount: 1,
        amenities: ["Ocean view", "Fireplace", "Parking", "EV charger", "Garden"],
        imageUrl: "/images/coastal-pavilion.jpg",
        gallery: [
          "/images/coastal-pavilion.jpg",
          "/images/villa-limestone.jpg"
        ],
        videoUrl: "/videos/tour-coastal.mp4",
        videoChapters: [
          { label: "Pacific Horizon", time: 0 },
          { label: "Veranda Deck", time: 2.1 },
          { label: "Glass Overhang", time: 3.7 }
        ],
        coordinates: { x: 14, y: 47 },
        host: {
          name: "Arthur Vance",
          role: "Private Seller",
          since: "2024",
          responseTime: "Within 3 hours"
        },
        description:
          "Cantilevered lightly above coastal sagebrush, this architectural residence frames uninterrupted misty Pacific horizons in board-formed concrete, weathered cedar, and low-iron glass.",
        highlights: [
          "2.4 private coastal acres with deeded trail access",
          "Off-grid solar array + dual battery storage",
          "Radiant-heated honed limestone floors throughout"
        ],
        ownerId: "seed",
        createdAt: "2026-10-22T10:00:00.000Z",
        reviews: [
          {
            id: "rev-6",
            author: "Elena S.",
            rating: 4.92,
            date: "2026-11-15",
            comment: "Toured at sunset—the proportions and acoustic calm are extraordinary."
          }
        ]
      },
      {
        id: "prop-5",
        title: "Linen Light Residence",
        location: "Kyoto, Japan",
        country: "Japan",
        mode: "rent",
        category: "Homes",
        pricePerNight: 295,
        salePrice: null,
        bedrooms: 3,
        bathrooms: 2,
        maxGuests: 5,
        sqft: 1820,
        yearBuilt: 2021,
        rating: 4.95,
        reviewCount: 1,
        amenities: ["Garden", "Workspace", "Fireplace"],
        imageUrl: "/images/kyoto-machiya.jpg",
        gallery: [
          "/images/kyoto-machiya.jpg",
          "/images/loft-scandi.jpg",
          "/images/cabin-nordic.jpg"
        ],
        videoUrl: "/videos/hero-ambient.mp4",
        videoChapters: [
          { label: "Morning Light", time: 0 },
          { label: "Archway Lounge", time: 2.3 },
          { label: "Garden Breeze", time: 4.2 }
        ],
        coordinates: { x: 84, y: 52 },
        host: {
          name: "Kenji Sato",
          role: "Design Studio Host",
          since: "2021",
          responseTime: "Within 1 hour"
        },
        description:
          "A contemporary machiya reimagined with sheer linen curtains, hinoki soaking tub, and a tranquil gravel courtyard that softens every hour of daylight.",
        highlights: [
          "Deep hinoki cypress soaking bath",
          "Hand-troweled earthen walls & tatami alcove",
          "5 minutes walk to Philosopher's Path"
        ],
        ownerId: "seed",
        createdAt: "2026-10-25T10:00:00.000Z",
        reviews: [
          {
            id: "rev-7",
            author: "Mei T.",
            rating: 4.95,
            date: "2026-11-27",
            comment: "So serene we cancelled half our itinerary just to read by the arched window."
          }
        ]
      },
      {
        id: "prop-6",
        title: "Sanded Cedar Studio",
        location: "Portland, Oregon",
        country: "United States",
        mode: "rent",
        category: "Studios",
        pricePerNight: 145,
        salePrice: null,
        bedrooms: 1,
        bathrooms: 1,
        maxGuests: 2,
        sqft: 680,
        yearBuilt: 2023,
        rating: 4.85,
        reviewCount: 1,
        amenities: ["Workspace", "Garden", "Parking", "Pet-friendly"],
        imageUrl: "/images/cabin-nordic.jpg",
        gallery: [
          "/images/cabin-nordic.jpg",
          "/images/coastal-pavilion.jpg"
        ],
        videoUrl: "/videos/tour-cabin.mp4",
        videoChapters: [
          { label: "Cedar Exterior", time: 0 },
          { label: "Studio Interior", time: 2.2 },
          { label: "Fern Garden", time: 3.8 }
        ],
        coordinates: { x: 18, y: 34 },
        host: {
          name: "Owen Mercer",
          role: "Ceramicist",
          since: "2022",
          responseTime: "Within 2 hours"
        },
        description:
          "An intimate backyard garden studio wrapped in western red cedar, custom birch joinery, and quiet skylights designed for solo retreats or creative work.",
        highlights: [
          "Private fern courtyard entrance",
          "Pour-over coffee bar with local roasts",
          "Fast symmetric fiber & acoustic insulation"
        ],
        ownerId: "seed",
        createdAt: "2026-11-01T10:00:00.000Z",
        reviews: [
          {
            id: "rev-8",
            author: "Hannah L.",
            rating: 4.85,
            date: "2026-11-20",
            comment: "Small, immaculate, and full of calm natural light even on rainy mornings."
          }
        ]
      },
      {
        id: "prop-7",
        title: "Limestone Terrace Residence",
        location: "Deià, Mallorca",
        country: "Spain",
        mode: "buy",
        category: "Villas",
        pricePerNight: null,
        salePrice: 1240000,
        bedrooms: 3,
        bathrooms: 3,
        maxGuests: 6,
        sqft: 2680,
        yearBuilt: 2020,
        rating: 4.91,
        reviewCount: 1,
        amenities: ["Pool", "Ocean view", "Garden", "Parking"],
        imageUrl: "/images/villa-limestone.jpg",
        gallery: [
          "/images/villa-limestone.jpg",
          "/images/coastal-pavilion.jpg"
        ],
        videoUrl: "/videos/tour-villa.mp4",
        videoChapters: [
          { label: "Stone Terrace", time: 0 },
          { label: "Archways", time: 1.9 },
          { label: "Poolside", time: 3.5 }
        ],
        coordinates: { x: 46, y: 63 },
        host: {
          name: "Mateo Serra",
          role: "Boutique Realty",
          since: "2018",
          responseTime: "Within 1 hour"
        },
        description:
          "Dry-stone Tramuntana terraces frame this quiet limestone villa overlooking olive groves and distant sea mist, thoughtfully updated for year-round living.",
        highlights: [
          "Licensed tourist & residential deed",
          "Rainwater cistern & Mediterranean drought garden",
          "Shaded pergola dining overlooking valley"
        ],
        ownerId: "seed",
        createdAt: "2026-11-05T10:00:00.000Z",
        reviews: [
          {
            id: "rev-9",
            author: "David P.",
            rating: 4.91,
            date: "2026-11-25",
            comment: "Timeless stonework and unusually peaceful proportions."
          }
        ]
      },
      {
        id: "prop-8",
        title: "Oatmeal Shore Cottage",
        location: "Tofino, Canada",
        country: "Canada",
        mode: "both",
        category: "Homes",
        pricePerNight: 230,
        salePrice: 740000,
        bedrooms: 2,
        bathrooms: 1.5,
        maxGuests: 4,
        sqft: 1410,
        yearBuilt: 2022,
        rating: 4.88,
        reviewCount: 1,
        amenities: ["Ocean view", "Fireplace", "Pet-friendly", "Parking"],
        imageUrl: "/images/coastal-pavilion.jpg",
        gallery: [
          "/images/coastal-pavilion.jpg",
          "/images/cabin-nordic.jpg"
        ],
        videoUrl: "/videos/tour-coastal.mp4",
        videoChapters: [
          { label: "Shoreline Mist", time: 0 },
          { label: "Deck Horizon", time: 2.0 },
          { label: "Quiet Lounge", time: 3.8 }
        ],
        coordinates: { x: 11, y: 28 },
        host: {
          name: "Clara Reid",
          role: "Coastal Architect",
          since: "2021",
          responseTime: "Within 2 hours"
        },
        description:
          "Steps from a quiet crescent cove, this soft-toned timber and concrete cottage blends effortlessly into coastal fog, cedar windbreaks, and tidepools.",
        highlights: [
          "Outdoor warm cedar rinse shower",
          "Panoramic corner window seat",
          "Available for weekend stays or full ownership"
        ],
        ownerId: "seed",
        createdAt: "2026-11-10T10:00:00.000Z",
        reviews: [
          {
            id: "rev-10",
            author: "Sophie G.",
            rating: 4.88,
            date: "2026-11-28",
            comment: "Listening to the soft tide from the veranda is pure calm."
          }
        ]
      }
    ],
    bookings: [
      {
        id: "bk-101",
        propertyId: "prop-2",
        guestName: "Maya Lin",
        guestEmail: "maya.lin@haven.place",
        checkIn: "2026-12-18",
        checkOut: "2026-12-21",
        guests: 2,
        nights: 3,
        nightlyRate: 215,
        serviceFee: 65,
        totalPrice: 710,
        status: "confirmed",
        createdAt: "2026-12-01T12:00:00.000Z"
      }
    ],
    offers: [
      {
        id: "of-201",
        propertyId: "prop-4",
        type: "tour",
        buyerName: "Maya Lin",
        buyerEmail: "maya.lin@haven.place",
        preferredDate: "2026-12-14",
        preferredTime: "11:00",
        offerAmount: null,
        financing: "Private Viewing",
        notes: "Interested in checking morning sunlight orientation.",
        status: "scheduled",
        createdAt: "2026-12-01T15:30:00.000Z"
      }
    ],
    messages: [
      {
        id: "msg-1",
        propertyId: "prop-1",
        senderName: "Maya Lin",
        recipientName: "Helena Costa",
        text: "Hello Helena, is the courtyard pool heated in late December?",
        reply: "Hi Maya — yes, it stays at a gentle 27°C year-round.",
        createdAt: "2026-12-01T09:15:00.000Z"
      }
    ]
  };
}
