// Server-side Test Seed Builder — NEVER published in public/ and NEVER served in Prod (APP_ENV !== "test").

export const TEST_ADMIN_EMAILS = ["admin@opgang.app", "owner@opgang.app"];
export const TEST_ADMIN_DOMAINS = ["@opgang.app", "@opgang.dk", "@hallway.app", "@hallway.dk"];

export function buildTestSeedState(now, SEVEN_DAYS_MS, DEFAULT_BUILDING_TOPICS, locale) {
  var loc = locale || { lang: "en", country: "US", defaultComplexId: "cx-ocean-90401" };
  return {
    version: 1,
    seedVersion: 2,
    lang: loc.lang,
    viewMode: "classic",
    boardViewRole: "admin",
    activeTab: "board",
    selectedTopic: "all",
    selectedArchiveTopic: "all",
    activeComplexId: loc.defaultComplexId,
    activeEntrance: "ALL",
    archiveOpen: false,
    collapsedGroups: {},
    collapsedArchiveGroups: {},
    collapsedPosts: {},
    collapsedResources: {},
    collapsedContactPosts: {},
    mainAdminPreview: false,
    signedOut: true,
    currentUserId: loc.defaultComplexId === "cx-strand-2770" ? "u-demo-dk" : "u-demo-1",
    formOpenedAt: now,
    complexes: [
      {
        id: "cx-ocean-90401",
        inviteCode: "SANTA-90401",
        name: "Ocean Park Lofts",
        address: "2410 Ocean Park Blvd",
        postalCode: "90401",
        country: "US",
        communityType: "complex",
        addresses: [
          { address: "2410 Ocean Park Blvd", postalCode: "90401" },
          { address: "112 Hill St", postalCode: "90401" },
          { address: "88 Cedar Ln", postalCode: "90401" }
        ],
        entrances: ["2410 Ocean Park Blvd", "112 Hill St", "88 Cedar Ln"],
        enabledTopics: DEFAULT_BUILDING_TOPICS.slice(),
        createdByEmail: "maya@oceanpark.example",
        admins: [
          { username: "maya_apt4b", email: "maya@oceanpark.example" },
          { username: "david_admin", email: "david@oceanpark.example" }
        ]
      },
      {
        id: "cx-strand-2770",
        inviteCode: "STRAND-2770",
        name: "Strandvejen Opgang 14",
        address: "Strandvejen 14",
        postalCode: "2770",
        country: "DK",
        communityType: "single_building",
        addresses: [
          { address: "Strandvejen 14", postalCode: "2770" }
        ],
        entrances: ["Strandvejen 14"],
        enabledTopics: DEFAULT_BUILDING_TOPICS.slice(),
        createdByEmail: "anders@strand14.example",
        admins: [
          { username: "anders_3tv", email: "anders@strand14.example" },
          { username: "freja_st", email: "freja@strand14.example" }
        ]
      }
    ],
    users: [
      {
        id: "u-demo-1",
        complexId: "cx-ocean-90401",
        username: "maya_apt4b",
        email: "maya@oceanpark.example",
        entrance: "2410 Ocean Park Blvd",
        unitNumber: "4B",
        unitStatus: "verified",
        verified: true,
        verifyCode: "482910",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-admin2",
        complexId: "cx-ocean-90401",
        username: "david_admin",
        email: "david@oceanpark.example",
        entrance: "112 Hill St",
        unitNumber: "2C",
        unitStatus: "verified",
        verified: true,
        verifyCode: "482911",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-resident",
        complexId: "cx-ocean-90401",
        username: "sara_resident",
        email: "sara@oceanpark.example",
        entrance: "2410 Ocean Park Blvd",
        unitNumber: "3A",
        unitStatus: "verified",
        verified: true,
        verifyCode: "314159",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-verified",
        complexId: "cx-ocean-90401",
        username: "claire_verified",
        email: "claire@oceanpark.example",
        entrance: "2410 Ocean Park Blvd",
        unitNumber: "5C",
        unitStatus: "verified",
        verified: true,
        verifyCode: "271828",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-2",
        complexId: "cx-ocean-90401",
        username: "liam_2a",
        email: "liam@oceanpark.example",
        entrance: "112 Hill St",
        unitNumber: "2A",
        unitStatus: "verified",
        verified: true,
        verifyCode: "193847",
        flagged: true,
        flagReason: "Repeatedly listed commercial promo links in Free & Borrow"
      },
      {
        id: "u-demo-3",
        complexId: "cx-ocean-90401",
        username: "carlos_1b",
        email: "carlos@oceanpark.example",
        entrance: "112 Hill St",
        unitNumber: "1B",
        unitStatus: "verified",
        verified: true,
        verifyCode: "518290",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-4",
        complexId: "cx-ocean-90401",
        username: "nora_3c",
        email: "nora@oceanpark.example",
        entrance: "88 Cedar Ln",
        unitNumber: "3C",
        unitStatus: "verified",
        verified: true,
        verifyCode: "629104",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-5",
        complexId: "cx-ocean-90401",
        username: "emil_88",
        email: "emil@oceanpark.example",
        entrance: "88 Cedar Ln",
        unitNumber: "1A",
        unitStatus: "verified",
        verified: true,
        verifyCode: "629105",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-dk",
        complexId: "cx-strand-2770",
        username: "anders_3tv",
        email: "anders@strand14.example",
        entrance: "Strandvejen 14",
        unitNumber: "3. tv",
        unitStatus: "verified",
        verified: true,
        verifyCode: "774120",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-dk-3",
        complexId: "cx-strand-2770",
        username: "freja_st",
        email: "freja@strand14.example",
        entrance: "Strandvejen 14",
        unitNumber: "st. tv",
        unitStatus: "verified",
        verified: true,
        verifyCode: "445566",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-dk-res",
        complexId: "cx-strand-2770",
        username: "mette_2th",
        email: "mette@strand14.example",
        entrance: "Strandvejen 14",
        unitNumber: "2. th",
        unitStatus: "verified",
        verified: true,
        verifyCode: "654321",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-demo-dk-verified",
        complexId: "cx-strand-2770",
        username: "kasper_1th",
        email: "kasper@strand14.example",
        entrance: "Strandvejen 14",
        unitNumber: "1. th",
        unitStatus: "verified",
        verified: true,
        verifyCode: "112233",
        flagged: false,
        flagReason: ""
      },
      {
        id: "u-owner",
        complexId: "",
        username: "app_admin",
        email: "admin@opgang.app",
        isAppAdmin: true,
        entrance: "",
        unitNumber: "",
        unitStatus: "none",
        verified: true,
        verifyCode: "000000",
        flagged: false,
        flagReason: ""
      }
    ],
    posts: [
      {
        id: "p-101",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-1",
        topic: "update",
        title: "Water shutoff Tuesday 9:00–11:30 AM",
        body: "Plumbers are replacing the main shutoff valve on 2410 Ocean Park Blvd.\nFill a kettle ahead of time.",
        entrance: "2410 Ocean Park Blvd",
        status: "active",
        statusReason: "",
        pinned: true,
        imageData: "",
        createdAt: now - 3600 * 1000 * 5,
        lastActivityAt: now - 3600 * 1000 * 1.5,
        history: [
          {
            title: "Water shutoff Tuesday morning",
            body: "Plumbers are replacing the main shutoff valve on 2410 Ocean Park Blvd.",
            editedAt: now - 3600 * 1000 * 4
          }
        ],
        replies: [
          {
            id: "r-1",
            authorId: "u-demo-2",
            body: "Thanks for the heads up!",
            createdAt: now - 3600 * 1000 * 2
          },
          {
            id: "r-2",
            authorId: "u-demo-4",
            body: "Appreciate the warning—will fill pitchers tonight.",
            createdAt: now - 3600 * 1000 * 1.5
          }
        ]
      },
      {
        id: "p-102",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-2",
        topic: "free",
        title: "Bosch cordless drill available to borrow",
        body: "Charged with masonry bits if anyone is mounting shelves this weekend.",
        entrance: "112 Hill St",
        status: "active",
        statusReason: "",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 20,
        lastActivityAt: now - 3600 * 1000 * 18,
        history: [],
        replies: [
          {
            id: "r-3",
            authorId: "u-demo-3",
            body: "Might take you up on that Saturday morning!",
            createdAt: now - 3600 * 1000 * 18
          }
        ]
      },
      {
        id: "p-103",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-1",
        topic: "general",
        title: "Courtyard herb planter boxes",
        body: "Added basil and rosemary near the bike racks—feel free to snip for dinner.",
        entrance: "2410 Ocean Park Blvd",
        status: "active",
        statusReason: "",
        pinned: false,
        imageData: "",
        createdAt: now - SEVEN_DAYS_MS - 3600 * 1000 * 4,
        lastActivityAt: now - SEVEN_DAYS_MS - 3600 * 1000 * 4,
        history: [],
        replies: []
      },
      {
        id: "p-104",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-4",
        topic: "favor",
        title: "Plant watering swap while away Oct 18–22",
        body: "Happy to return the favor anytime or watch mail while you travel.",
        entrance: "88 Cedar Ln",
        status: "active",
        statusReason: "",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 8,
        lastActivityAt: now - 3600 * 1000 * 6,
        history: [],
        replies: [
          {
            id: "r-4",
            authorId: "u-demo-5",
            body: "I am in town those days and glad to water yours!",
            createdAt: now - 3600 * 1000 * 6
          }
        ]
      },
      {
        id: "p-105",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-3",
        topic: "amenity",
        title: "Washer #2 coin slot cleared & running smooth",
        body: "Left an extra dryer sheet pack on the folding counter for anyone doing laundry.",
        entrance: "",
        status: "active",
        statusReason: "",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 11,
        lastActivityAt: now - 3600 * 1000 * 11,
        history: [],
        replies: []
      },
      {
        id: "p-106",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-verified",
        topic: "general",
        title: "Extra moving boxes stacked neatly by East exit",
        body: "About 12 medium U-Haul boxes broken down flat—help yourself before Thursday recycling.",
        entrance: "",
        status: "active",
        statusReason: "",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 4,
        lastActivityAt: now - 3600 * 1000 * 3,
        history: [],
        replies: [
          {
            id: "r-5",
            authorId: "u-demo-resident",
            body: "Grabbed 4 for closet storage—thank you!",
            createdAt: now - 3600 * 1000 * 3
          }
        ]
      },
      {
        id: "p-108",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-resident",
        topic: "general",
        title: "Found navy umbrella in 2410 lobby",
        body: "Left it on the mail shelf hook for pickup.",
        entrance: "2410 Ocean Park Blvd",
        status: "archived",
        statusReason: "",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 48,
        lastActivityAt: now - 3600 * 1000 * 36,
        history: [],
        replies: []
      },
      {
        id: "p-109",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-2",
        topic: "amenity",
        title: "Hallway heater schedule (locked thread)",
        body: "Sharing notes before the seasonal timer adjustment.",
        entrance: "",
        status: "disabled",
        disabledByAdmin: true,
        statusReason: "Thread locked by admin pending maintenance review.",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 30,
        lastActivityAt: now - 3600 * 1000 * 28,
        history: [],
        replies: []
      },
      {
        id: "p-110",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-2",
        topic: "general",
        title: "Commercial flyer promo (Admin-only removed)",
        body: "Off-topic third-party promo removed from residents.",
        entrance: "",
        status: "removed",
        removedBy: "maya_apt4b",
        removedAt: now - 3600 * 1000 * 12,
        statusReason: "Off-topic commercial solicitation (removed by @maya_apt4b).",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 26,
        lastActivityAt: now - 3600 * 1000 * 26,
        history: [],
        replies: []
      },
      {
        id: "p-201",
        complexId: "cx-strand-2770",
        authorId: "u-demo-dk",
        topic: "general",
        title: "Velkommen til Opgang 14",
        body: "Brug tavlen til hurtige beskeder, lån af værktøj og nabohjælp i opgangen.",
        entrance: "Strandvejen 14",
        status: "active",
        statusReason: "",
        pinned: true,
        imageData: "",
        createdAt: now - 3600 * 1000 * 12,
        lastActivityAt: now - 3600 * 1000 * 9,
        history: [],
        replies: [
          {
            id: "r-dk-1",
            authorId: "u-demo-dk-res",
            body: "Dejligt med en rolig tavle til opgangen!",
            createdAt: now - 3600 * 1000 * 9
          }
        ]
      },
      {
        id: "p-202",
        complexId: "cx-strand-2770",
        authorId: "u-demo-dk-verified",
        topic: "free",
        title: "Trappestige (3 trin) kan lånes",
        body: "Står i cykelkælderen med mit navn på — bare smid en besked først.",
        entrance: "Strandvejen 14",
        status: "active",
        statusReason: "",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 15,
        lastActivityAt: now - 3600 * 1000 * 15,
        history: [],
        replies: []
      },
      {
        id: "p-203",
        complexId: "cx-strand-2770",
        authorId: "u-demo-dk-3",
        topic: "update",
        title: "Vinduespudser kommer torsdag kl. 9–12",
        body: "Husk at lukke altandøre og fjerne krukker fra vindueskarmen på trappesiden.",
        entrance: "Strandvejen 14",
        status: "active",
        statusReason: "",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 7,
        lastActivityAt: now - 3600 * 1000 * 7,
        history: [],
        replies: []
      },
      {
        id: "p-204",
        complexId: "cx-strand-2770",
        authorId: "u-demo-dk-res",
        topic: "amenity",
        title: "Vaskekælder tidsplan (låst tråd)",
        body: "Forslag om nye tider i weekenden.",
        entrance: "Strandvejen 14",
        status: "disabled",
        disabledByAdmin: true,
        statusReason: "Tråd låst af lokal admin efter vedtagelse.",
        pinned: false,
        imageData: "",
        createdAt: now - 3600 * 1000 * 40,
        lastActivityAt: now - 3600 * 1000 * 38,
        history: [],
        replies: []
      }
    ],
    resources: [
      { id: "res-1", complexId: "cx-ocean-90401", authorId: "u-demo-1", category: "", title: "24/7 Emergency Plumbing Dispatch", contact: "(310) 555-0194 — Ref #OP-904", flagged: false, flagReason: "", status: "active", createdAt: now - SEVEN_DAYS_MS * 3 },
      { id: "res-2", complexId: "cx-ocean-90401", authorId: "u-demo-admin2", category: "", title: "Resident Board Mailbox & Minutes", contact: "board@oceanpark.example", flagged: false, flagReason: "", status: "active", createdAt: now - SEVEN_DAYS_MS * 2 },
      { id: "res-4", complexId: "cx-ocean-90401", authorId: "u-demo-4", category: "", title: "Santa Monica Bulky Item Pickup", contact: "Call (310) 458-2223 · 48h advance request", flagged: false, flagReason: "", status: "active", createdAt: now - SEVEN_DAYS_MS },
      { id: "res-7", complexId: "cx-ocean-90401", authorId: "u-demo-2", category: "", title: "Outdated towing line (removed sample)", contact: "(310) 555-0000", flagged: false, flagReason: "", status: "removed", removedBy: "maya_apt4b", removedAt: now - 3600 * 1000 * 10, removeReason: "Outdated number", createdAt: now - SEVEN_DAYS_MS },
      { id: "res-3", complexId: "cx-strand-2770", authorId: "u-demo-dk", category: "", title: "VVS Døgnvagt (Kastrup)", contact: "+45 32 50 11 22", flagged: false, flagReason: "", status: "active", createdAt: now - SEVEN_DAYS_MS * 3 },
      { id: "res-5", complexId: "cx-strand-2770", authorId: "u-demo-dk-3", category: "", title: "Låsesmed & Nødbiksen Amager", contact: "+45 32 55 80 90 (døgnåben)", flagged: false, flagReason: "", status: "active", createdAt: now - SEVEN_DAYS_MS }
    ],
    contactPosts: [
      {
        id: "cp-101",
        complexId: "cx-ocean-90401",
        authorId: "u-demo-resident",
        title: "Porch light flickering at 2410 entrance",
        body: "The motion sensor light above the main steps flickers after dusk. Could local admins check with maintenance?",
        status: "active",
        statusReason: "",
        createdAt: now - 3600 * 1000 * 14,
        lastActivityAt: now - 3600 * 1000 * 10,
        history: [],
        replies: [
          {
            id: "cr-101",
            authorId: "u-demo-1",
            body: "Logged with the electrician for Wednesday morning—thanks for letting us know!",
            createdAt: now - 3600 * 1000 * 10
          }
        ]
      },
      {
        id: "cp-201",
        complexId: "cx-strand-2770",
        authorId: "u-demo-dk-res",
        title: "Hoveddør lukker trægt",
        body: "Dørpumpen ved Strandvejen 14 smækker lidt hårdt i blæsevejr.",
        status: "active",
        statusReason: "",
        createdAt: now - 3600 * 1000 * 16,
        lastActivityAt: now - 3600 * 1000 * 12,
        history: [],
        replies: [
          {
            id: "cr-201",
            authorId: "u-demo-dk",
            body: "Tak Mette — Freja og jeg justerer dørpumpen i weekenden.",
            createdAt: now - 3600 * 1000 * 12
          }
        ]
      }
    ],
    signInLogs: [
      { id: "log-1", email: "maya@oceanpark.example", event: "Verified sign-in", complexId: "cx-ocean-90401", at: now - 3600 * 1000 * 6 }
    ],
    unitVerifications: [],
    emailNotifications: [],
    privateMessages: [],
    handshakes: [
      { fromUserId: "u-demo-4", targetUserId: "u-demo-1", postId: "p-101", at: now - 3600 * 1000 * 4 },
      { fromUserId: "u-demo-3", targetUserId: "u-demo-1", postId: "p-101", at: now - 3600 * 1000 * 3 },
      { fromUserId: "u-demo-1", targetUserId: "u-demo-2", postId: "p-102", at: now - 3600 * 1000 * 17 },
      { fromUserId: "u-demo-verified", targetUserId: "u-demo-4", postId: "p-104", at: now - 3600 * 1000 * 5 },
      { fromUserId: "u-demo-dk-3", targetUserId: "u-demo-dk", postId: "p-201", at: now - 3600 * 1000 * 8 },
      { fromUserId: "u-demo-dk", targetUserId: "u-demo-dk-3", postId: "p-203", at: now - 3600 * 1000 * 6 }
    ]
  };
}
