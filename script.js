/* ==========================================================================
   SAI SRINIVASA AUTOMOBILES — CUSTOMER WEBSITE LOGIC
   Primary Call & WhatsApp Number: 8790460012
   ========================================================================== */

const PRIMARY_PHONE = '8790460012';
const WHATSAPP_BASE = `https://wa.me/91${PRIMARY_PHONE}`;
const API_BASE = '/api';

const IMG_ASSETS = {
    brakePads: '/src/assets/images/part_brake_pads_1798309695880.jpg',
    brakeShoes: '/src/assets/images/part_brake_shoes_1798309694271.jpg',
    clutchPlates: '/src/assets/images/part_clutch_plates_1798309695446.jpg',
    clutchCable: '/src/assets/images/part_cables_1798309715319.jpg',
    accelCable: '/src/assets/images/part_accelerator_cable_1798309799236.jpg',
    chainSprocket: '/src/assets/images/part_chain_sprocket_1798309695707.jpg',
    airFilter: '/src/assets/images/part_air_filter_1798309694872.jpg',
    oilFilter: '/src/assets/images/part_oil_filter_1798309694906.jpg',
    sparkPlugs: '/src/assets/images/part_spark_plugs_1798309713927.jpg',
    battery: '/src/assets/images/part_battery_1798309715558.jpg',
    bulbs: '/src/assets/images/part_bulbs_1798309712969.jpg',
    indicators: '/src/assets/images/part_indicators_1798309718405.jpg',
    mirrors: '/src/assets/images/part_mirrors_1798309716215.jpg',
    levers: '/src/assets/images/part_levers_1798309716331.jpg',
    bearings: '/src/assets/images/part_bearings_1798309717414.jpg',
    pistonKit: '/src/assets/images/part_piston_kit_1798309735772.jpg',
    pistonRings: '/src/assets/images/part_piston_rings_1798309739539.jpg',
    engineGaskets: '/src/assets/images/part_engine_gaskets_1798309742950.jpg',
    shockAbsorber: '/src/assets/images/part_shock_absorber_1798309742945.jpg',
    tyresTubes: '/src/assets/images/branded_tyres_clean_1798125125422.jpg',
    electrical: '/src/assets/images/part_electrical_components_1798309738172.jpg',
    brakeDiscPads: '/src/assets/images/part_brake_disc_pads_1798309743863.jpg',
    clutchPressure: '/src/assets/images/part_clutch_pressure_plate_1798309740680.jpg',
    fuelFilter: '/src/assets/images/part_fuel_filter_1798309744095.jpg',
    engineMount: '/src/assets/images/part_engine_mount_1798309795632.jpg',
    driveBelts: '/src/assets/images/part_drive_belts_1798309796485.jpg',
    suspensionArm: '/src/assets/images/part_suspension_arm_1798309795498.jpg',
    steeringParts: '/src/assets/images/part_steering_parts_1798309794773.jpg',
    radiator: '/src/assets/images/part_radiator_1798309797901.jpg',
    tractorBrake: '/src/assets/images/part_tractor_brake_1798309797422.jpg',
    tractorHyd: '/src/assets/images/tractor_hydraulic_1798120851677.jpg',
    waterPump: '/src/assets/images/part_water_pump_1798309796779.jpg',
    transmissionGears: '/src/assets/images/part_transmission_gears_1798309797261.jpg'
};

function makeFallbackPart(id, name, teluguName, vehicle, category, compatible, desc, image) {
    return {
        id: String(id),
        name,
        teluguName,
        vehicle,
        category,
        price: 'Contact Shop',
        availability: 'Confirm with Shop',
        compatible,
        desc,
        image
    };
}

const fallbackSparePartsData = [
    // Two-Wheeler Parts (20)
    makeFallbackPart(1, 'Brake Pads', 'బ్రేక్ ప్యాడ్స్', 'Two Wheeler', 'Brake', 'Hero Splendor, Honda Shine, Bajaj Pulsar, TVS Apache, Activa, Access', 'Disc brake pads offering reliable stopping grip and controlled heat dissipation for daily riding.', IMG_ASSETS.brakePads),
    makeFallbackPart(2, 'Brake Shoes', 'బ్రేక్ షూస్', 'Two Wheeler', 'Brake', 'Hero HF Deluxe, Passion, Honda Activa, TVS Jupiter, Bajaj Platina', 'Front and rear drum brake shoes engineered for smooth, quiet braking on commuter bikes and scooters.', IMG_ASSETS.brakeShoes),
    makeFallbackPart(3, 'Clutch Plates', 'క్లచ్ ప్లేట్స్', 'Two Wheeler', 'Clutch', 'Hero Splendor, Pulsar 150/180, Honda Unicorn, TVS Raider, Apache', 'Heat-resistant friction clutch plates for clean gear shifts and consistent engine pickup.', IMG_ASSETS.clutchPlates),
    makeFallbackPart(4, 'Clutch Cables', 'క్లచ్ కేబుల్స్', 'Two Wheeler', 'Cables', 'Hero, Bajaj, Honda, TVS, Yamaha & Suzuki commuter models', 'Low-friction inner-wired clutch cables designed for smooth lever action and long service life.', IMG_ASSETS.clutchCable),
    makeFallbackPart(5, 'Accelerator Cables', 'యాక్సిలరేటర్ కేబుల్స్', 'Two Wheeler', 'Cables', 'Honda Activa, Dio, TVS Jupiter, Hero Splendor, Bajaj Pulsar', 'Responsive throttle cables built to resist stretching and weather wear in daily city and highway rides.', IMG_ASSETS.accelCable),
    makeFallbackPart(6, 'Chains and Sprockets', 'చైన్ & స్ప్రోకెట్ కిట్', 'Two Wheeler', 'Drivetrain', 'Hero Splendor/Passion, Bajaj Pulsar, TVS Apache, Honda Shine/Unicorn', 'Matched roller drive chain and hardened front/rear sprocket kits for smooth power delivery.', IMG_ASSETS.chainSprocket),
    makeFallbackPart(7, 'Air Filters', 'ఎయిర్ ఫిల్టర్లు', 'Two Wheeler', 'Filters', 'Honda Activa/Shine, Hero Splendor/Maestro, TVS Jupiter, Bajaj Pulsar', 'Pleated micro-mesh air filters keeping dust and road grit out of the engine intake.', IMG_ASSETS.airFilter),
    makeFallbackPart(8, 'Oil Filters', 'ఆయిల్ ఫిల్టర్లు', 'Two Wheeler', 'Filters', 'Bajaj Pulsar/Discover, TVS Apache, Honda Unicorn, Yamaha FZ', 'Engine oil filter elements trapping fine metal particles to protect bearings and cylinder walls.', IMG_ASSETS.oilFilter),
    makeFallbackPart(9, 'Spark Plugs', 'స్పార్క్ ప్లగ్స్', 'Two Wheeler', 'Electrical', 'Most 100cc–200cc bikes and scooters (Hero, Honda, TVS, Bajaj, Yamaha)', 'Consistent ignition spark plugs supporting easy cold starts and efficient fuel combustion.', IMG_ASSETS.sparkPlugs),
    makeFallbackPart(10, 'Batteries', 'బ్యాటరీలు', 'Two Wheeler', 'Battery', 'Self-start motorcycles and gearless scooters (4Ah, 5Ah, 7Ah, 9Ah)', 'Maintenance-free 12V two-wheeler batteries for dependable starting power. Confirm size at shop.', IMG_ASSETS.battery),
    makeFallbackPart(11, 'Bulbs', 'హెడ్‌లైట్ & టెయిల్ బల్బులు', 'Two Wheeler', 'Electrical', 'Standard halogen and LED sockets for commuter bikes and scooters', 'Replacement headlight, tail light, and instrument panel bulbs for clear night visibility.', IMG_ASSETS.bulbs),
    makeFallbackPart(12, 'Indicators', 'ఇండికేటర్లు', 'Two Wheeler', 'Electrical', 'Hero, Honda, Bajaj, TVS, Royal Enfield & scooter turn lamps', 'Front and rear turn signal indicator assemblies with durable amber/clear lenses.', IMG_ASSETS.indicators),
    makeFallbackPart(13, 'Mirrors', 'సైడ్ మిర్రర్లు', 'Two Wheeler', 'Body & Controls', 'Left and right rear-view mirrors for bikes and scooters', 'Wide-angle vibration-resistant rear-view mirrors for safer traffic awareness.', IMG_ASSETS.mirrors),
    makeFallbackPart(14, 'Levers', 'క్లచ్ & బ్రేక్ లీవర్లు', 'Two Wheeler', 'Body & Controls', 'Hero, Honda, Bajaj, TVS, Yamaha handlebar lever sets', 'Durable aluminum brake and clutch levers built for comfortable grip and exact fitment.', IMG_ASSETS.levers),
    makeFallbackPart(15, 'Bearings', 'బేరింగ్స్', 'Two Wheeler', 'Bearings', 'Wheel hub, steering stem, crankshaft & engine shaft bearings', 'Precision sealed steel ball bearings reducing friction and wobble across wheel and engine assemblies.', IMG_ASSETS.bearings),
    makeFallbackPart(16, 'Piston Kits', 'పిస్టన్ కిట్లు', 'Two Wheeler', 'Engine', 'Popular 100cc–150cc two-wheeler engine rebuild sizes', 'Complete aluminum piston, pin, circlip, and ring kits for restoring engine compression.', IMG_ASSETS.pistonKit),
    makeFallbackPart(17, 'Engine Gaskets', 'ఇంజిన్ గ్యాస్కెట్లు', 'Two Wheeler', 'Engine', 'Hero, Honda, Bajaj, TVS single-cylinder engine overhaul kits', 'Full and top-end gasket sets engineered for oil-tight sealing during engine servicing.', IMG_ASSETS.engineGaskets),
    makeFallbackPart(18, 'Suspension Components', 'సస్పెన్షన్ విడిభాగాలు', 'Two Wheeler', 'Suspension', 'Front fork oil seals, fork tubes, rear shock absorbers & bushes', 'Replacement suspension parts restoring ride comfort and road stability over rough surfaces.', IMG_ASSETS.shockAbsorber),
    makeFallbackPart(19, 'Tyres and Tubes', 'టైర్లు & ట్యూబ్‌లు', 'Two Wheeler', 'Tyres', 'Front and rear tube-type & tubeless scooter and bike sizes', 'High-grip tyres and durable butyl inner tubes suited for rural and highway roads.', IMG_ASSETS.tyresTubes),
    makeFallbackPart(20, 'Electrical Components', 'ఎలక్ట్రికల్ విడిభాగాలు', 'Two Wheeler', 'Electrical', 'Regulator rectifiers, CDI/ECU units, ignition coils, switches & relays', 'Essential electrical replacement parts for charging, ignition, horn, and lighting circuits.', IMG_ASSETS.electrical),
    // Four-Wheeler Spare Parts (16 — parts only)
    makeFallbackPart(21, 'Brake Pads and Discs', 'కార్ బ్రేక్ ప్యాడ్స్ & డిస్కులు', 'Four Wheeler', 'Brake', 'Maruti Suzuki, Hyundai, Tata, Mahindra, Honda & Toyota passenger cars', 'Front/rear brake pad sets and ventilated brake discs. Spare parts only — car repairing not offered.', IMG_ASSETS.brakeDiscPads),
    makeFallbackPart(22, 'Clutch Kits', 'కార్ క్లచ్ కిట్లు', 'Four Wheeler', 'Clutch', 'Swift, Dzire, WagonR, i10, i20, Tiago, Bolero & popular hatchbacks/sedans', 'Matched clutch disc, pressure plate, and release bearing kits. Spare parts only.', IMG_ASSETS.clutchPressure),
    makeFallbackPart(23, 'Air Filters', 'కార్ ఎయిర్ ఫిల్టర్లు', 'Four Wheeler', 'Filters', 'Petrol and diesel passenger cars & utility vehicles', 'OEM-grade pleated air filters maintaining clean airflow for engine performance. Spare parts only.', IMG_ASSETS.airFilter),
    makeFallbackPart(24, 'Oil Filters', 'కార్ ఆయిల్ ఫిల్టర్లు', 'Four Wheeler', 'Filters', 'Maruti, Hyundai, Tata, Mahindra, Ford, Honda & Toyota engines', 'Spin-on and cartridge oil filters engineered for clean engine lubrication. Spare parts only.', IMG_ASSETS.oilFilter),
    makeFallbackPart(25, 'Fuel Filters', 'కార్ ఫ్యూయల్ ఫిల్టర్లు', 'Four Wheeler', 'Filters', 'Diesel and petrol four-wheeler fuel injection systems', 'High-efficiency fuel filters protecting injectors and pumps from moisture and debris. Spare parts only.', IMG_ASSETS.fuelFilter),
    makeFallbackPart(26, 'Engine Mounts', 'ఇంజిన్ మౌంట్లు', 'Four Wheeler', 'Engine', 'Popular hatchback, sedan, and MUV models', 'Rubber-to-metal engine and gearbox mounts reducing cabin vibration and engine movement. Spare parts only.', IMG_ASSETS.engineMount),
    makeFallbackPart(27, 'Belts', 'కార్ బెల్టులు (V-బెల్ట్ / టైమింగ్)', 'Four Wheeler', 'Belts', 'Alternator, AC, serpentine, fan & timing belt replacements', 'Reinforced EPDM drive and timing belts for reliable accessory and engine timing operation. Spare parts only.', IMG_ASSETS.driveBelts),
    makeFallbackPart(28, 'Bearings', 'కార్ బేరింగ్స్', 'Four Wheeler', 'Bearings', 'Wheel hub bearings, alternator, tensioner & clutch release bearings', 'Precision-ground automotive bearings supporting quiet, low-friction rotation. Spare parts only.', IMG_ASSETS.bearings),
    makeFallbackPart(29, 'Spark Plugs', 'కార్ స్పార్క్ ప్లగ్స్', 'Four Wheeler', 'Electrical', 'Petrol passenger cars (Maruti, Hyundai, Honda, Tata, Toyota)', 'Copper and iridium-tip spark plug replacements for smooth idling and ignition. Spare parts only.', IMG_ASSETS.sparkPlugs),
    makeFallbackPart(30, 'Suspension Components', 'కార్ సస్పెన్షన్ విడిభాగాలు', 'Four Wheeler', 'Suspension', 'Lower arms, ball joints, link rods, bushes & stabilizer components', 'Heavy-duty underbody suspension parts maintaining wheel alignment and ride balance. Spare parts only.', IMG_ASSETS.suspensionArm),
    makeFallbackPart(31, 'Shock Absorbers', 'షాక్ అబ్జార్బర్లు', 'Four Wheeler', 'Suspension', 'Front MacPherson struts and rear hydraulic/gas shock absorbers', 'Damping struts and shock absorbers built for smooth handling across uneven roads. Spare parts only.', IMG_ASSETS.shockAbsorber),
    makeFallbackPart(32, 'Steering Components', 'స్టీరింగ్ విడిభాగాలు', 'Four Wheeler', 'Steering', 'Tie rod ends, rack ends, steering boots & power steering parts', 'Accurate steering linkage components restoring responsive vehicle control. Spare parts only.', IMG_ASSETS.steeringParts),
    makeFallbackPart(33, 'Radiator Components', 'రేడియేటర్ విడిభాగాలు', 'Four Wheeler', 'Cooling', 'Radiator caps, cooling fan motors, hoses, thermostats & coolant tanks', 'Cooling system replacement parts helping prevent engine overheating. Spare parts only.', IMG_ASSETS.radiator),
    makeFallbackPart(34, 'Batteries', 'కార్ బ్యాటరీలు', 'Four Wheeler', 'Battery', '12V petrol and diesel passenger vehicle battery ratings', 'Sealed automotive starting batteries for reliable cranking power. Confirm Ah rating at shop.', IMG_ASSETS.battery),
    makeFallbackPart(35, 'Electrical Components', 'కార్ ఎలక్ట్రికల్ విడిభాగాలు', 'Four Wheeler', 'Electrical', 'Relays, fuses, sensors, switches, bulbs, wiper motors & horn sets', 'Reliable electrical spare parts for lighting, ignition, and cabin controls. Spare parts only.', IMG_ASSETS.electrical),
    makeFallbackPart(36, 'Engine Gaskets', 'కార్ ఇంజిన్ గ్యాస్కెట్లు', 'Four Wheeler', 'Engine', 'Cylinder head gaskets, valve cover gaskets, sump & manifold seals', 'Multi-layer steel and composite gaskets ensuring leak-free engine seals. Spare parts only.', IMG_ASSETS.engineGaskets),
    // Tractor Parts (15)
    makeFallbackPart(37, 'Clutch Plates', 'ట్రాక్టర్ క్లచ్ ప్లేట్స్', 'Tractor', 'Clutch', 'Mahindra, John Deere, Swaraj, Massey Ferguson, Sonalika, Eicher', 'Heavy-duty single and dual-stage tractor clutch plates for high torque agricultural field work.', IMG_ASSETS.clutchPlates),
    makeFallbackPart(38, 'Pressure Plates', 'ప్రెషర్ ప్లేట్స్', 'Tractor', 'Clutch', 'Mahindra 275/575, Swaraj 744, Massey Ferguson, John Deere, Sonalika', 'Balanced clutch pressure plate assemblies designed for heavy trailer pulling and ploughing loads.', IMG_ASSETS.clutchPressure),
    makeFallbackPart(39, 'Brake Components', 'ట్రాక్టర్ బ్రేక్ విడిభాగాలు', 'Tractor', 'Brake', 'Oil-immersed brake discs, brake shoes, actuators & linkage kits', 'Reliable stopping parts engineered for wet and dry tractor braking systems.', IMG_ASSETS.tractorBrake),
    makeFallbackPart(40, 'Hydraulic Components', 'ట్రాక్టర్ హైడ్రాలిక్ విడిభాగాలు', 'Tractor', 'Hydraulics', 'Hydraulic pumps, lift cover kits, control valves, seals & O-rings', 'Heavy-duty hydraulic components supporting smooth implement lifting and draft control.', IMG_ASSETS.tractorHyd),
    makeFallbackPart(41, 'Steering Components', 'ట్రాక్టర్ స్టీరింగ్ విడిభాగాలు', 'Tractor', 'Steering', 'Spindles, drag links, tie rod ends, power steering cylinders & kits', 'Rugged mechanical and power steering components built for demanding field terrain.', IMG_ASSETS.steeringParts),
    makeFallbackPart(42, 'Engine Filters', 'ట్రాక్టర్ ఇంజిన్ ఫిల్టర్లు', 'Tractor', 'Filters', 'Air, oil, primary/secondary diesel & hydraulic tractor filter elements', 'Heavy-duty filtration elements safeguarding diesel tractor engines in dusty farm conditions.', IMG_ASSETS.fuelFilter),
    makeFallbackPart(43, 'Pistons', 'ట్రాక్టర్ పిస్టన్లు', 'Tractor', 'Engine', 'Leading Indian & utility diesel tractor engine series', 'High-strength diesel engine pistons designed for endurance under sustained heavy loads.', IMG_ASSETS.pistonKit),
    makeFallbackPart(44, 'Rings', 'ట్రాక్టర్ పిస్టన్ రింగులు', 'Tractor', 'Engine', 'Compression and oil-control piston ring sets for tractor engines', 'Precision-matched engine ring sets maintaining combustion seal and reducing oil consumption.', IMG_ASSETS.pistonRings),
    makeFallbackPart(45, 'Bearings', 'ట్రాక్టర్ బేరింగ్స్', 'Tractor', 'Bearings', 'Axle, gearbox, wheel hub, differential & PTO shaft bearings', 'Heavy-load tapered roller and ball bearings suited for agricultural machinery stresses.', IMG_ASSETS.bearings),
    makeFallbackPart(46, 'Gaskets', 'ట్రాక్టర్ గ్యాస్కెట్లు', 'Tractor', 'Engine', 'Head gaskets, overhaul kits, oil sump & hydraulic housing gaskets', 'High-pressure diesel engine and transmission sealing gasket sets.', IMG_ASSETS.engineGaskets),
    makeFallbackPart(47, 'Water Pumps', 'ట్రాక్టర్ వాటర్ పంపులు', 'Tractor', 'Cooling', 'Mahindra, Swaraj, John Deere, Massey Ferguson & Sonalika models', 'Cast-iron and precision-impeller coolant water pumps preventing overheating during long hours.', IMG_ASSETS.waterPump),
    makeFallbackPart(48, 'Radiator Components', 'ట్రాక్టర్ రేడియేటర్ విడిభాగాలు', 'Tractor', 'Cooling', 'Radiator hoses, pressure caps, cooling fans, cores & thermostats', 'Durable tractor cooling system spares built to perform in peak summer farming seasons.', IMG_ASSETS.radiator),
    makeFallbackPart(49, 'Electrical Components', 'ట్రాక్టర్ ఎలక్ట్రికల్ విడిభాగాలు', 'Tractor', 'Electrical', 'Starter motors, alternators, solenoids, switches, lamps & wiring', 'Rugged 12V electrical replacements supporting tractor ignition and field lighting.', IMG_ASSETS.electrical),
    makeFallbackPart(50, 'Belts', 'ట్రాక్టర్ ఫ్యాన్ & డ్రైవ్ బెల్టులు', 'Tractor', 'Belts', 'Fan belts, alternator belts & heavy-duty auxiliary V-belts', 'Heat- and dust-resistant drive belts sized for major tractor engine layouts.', IMG_ASSETS.driveBelts),
    makeFallbackPart(51, 'Transmission Components', 'ట్రాక్టర్ ట్రాన్స్‌మిషన్ విడిభాగాలు', 'Tractor', 'Transmission', 'Gear shafts, synchro rings, PTO couplings, oil seals & crown wheels', 'Precision drivetrain and gearbox spare parts supporting smooth multi-speed tractor operation.', IMG_ASSETS.transmissionGears)
];

let sparePartsData = [];
let currentLang = 'en';
let activeModalPart = null;

// --------------------------------------------------------------------------
// BILINGUAL TRANSLATIONS (ENGLISH & TELUGU)
// --------------------------------------------------------------------------
const translations = {
    en: {
        navHome: 'Home',
        navAbout: 'About',
        navServices: 'Services',
        navGallery: 'Gallery',
        navContact: 'Contact',
        navSpareParts: 'All Spare Parts',
        backToHome: 'Back to Home',
        callNow: 'Call Now',
        whatsappUs: 'WhatsApp',
        heroLocation: 'Nemali X Road, Madhira',
        heroBrandEyebrow: 'Sai Srinivasa <span class="accent">Automobiles</span>',
        heroTitle: 'Your Vehicle. <span class="accent">Our Responsibility.</span>',
        heroTagline: 'Quality Parts. Trusted Service. Every Time.',
        heroSubtitle: 'Dependable two-wheeler repair, genuine four-wheeler spare parts (parts only), and complete tractor mechanical works under one roof at Nemali X Road, Madhira.',
        heroPillBike: 'Two-Wheeler Repair &amp; Parts',
        heroPillCar: 'Four-Wheeler Parts Only',
        heroPillTractor: 'Complete Tractor Works',
        btnExploreServices: 'Explore Services',
        heroHoursNote: 'Open Daily',
        btnExploreParts: 'Browse 51 Spare Parts',
        servicesKicker: 'What We Do',
        servicesHeading: 'Focused Automobile Services &amp; Spare Parts',
        servicesSub: 'Practical repair expertise for two-wheelers and tractors, alongside genuine spare parts for cars, bikes, and tractors.',
        card1Sub: 'Repair &amp; Spare Parts',
        card1Title: 'Two-Wheeler Repair Services',
        card1Desc: 'Engine tuning, brake pads, clutch service, general maintenance, and genuine replacement parts for all commuter bikes and scooters.',
        card2Sub: 'Spare Parts Only',
        card2Title: 'Four-Wheeler Spare Parts',
        card2Desc: 'Stocked with car oil filters, air filters, brake pads, belts, spark plugs, electrical parts, and engine oils for popular models.',
        badgePartsOnly: 'Parts only — car repairing is not offered.',
        card3Sub: 'Mechanical Works &amp; Spares',
        card3Title: 'Tractor Repair &amp; Mechanical Works',
        card3Desc: 'Complete tractor repair, hydraulic servicing, engine work, clutch &amp; brake overhaul, and heavy-duty tractor spare parts.',
        exploreParts: 'Explore Parts',
        btnBrowseCarParts: 'Browse Car Parts',
        exploreTractor: 'View Tractor Works',
        tractorTag: 'Tractor Specialist',
        completeTractorWorksHeading: 'Complete Tractor Works',
        tractorWorksDesc: 'Handled directly by our experienced mechanic Veerababu, supporting Mahindra, John Deere, Swaraj, Massey Ferguson, Sonalika, and other leading tractor models.',
        featEngine: 'Engine Related Work',
        featClutch: 'Clutch &amp; Brake Work',
        featHydraulic: 'Hydraulic Work',
        featElectrical: 'Electrical Work',
        featSteering: 'Steering &amp; Suspension',
        featTractorSpares: 'Tractor Spare Parts',
        btnRequestTractor: 'Request Tractor Service',
        catalogKicker: 'Inventory',
        catalogHeading: 'Spare Parts Catalog',
        catalogSubtitle: 'Search available parts for two-wheelers, four-wheelers, and tractors. Confirm live stock at our shop.',
        allPartsHeading: 'Spare Parts Catalog',
        allPartsSubtitle: 'Browse genuine spare parts for two-wheelers, four-wheelers (parts only), and tractors. Call or WhatsApp 8790460012 for stock confirmation.',
        searchPlaceholder: 'Search part name, vehicle, or category...',
        filterAllVehicles: 'All Vehicles',
        filterTwoWheeler: 'Two Wheeler',
        filterFourWheeler: 'Four Wheeler',
        filterTractor: 'Tractor',
        filterAllCategories: 'All Categories',
        catEngine: 'Engine',
        catBrake: 'Brake',
        catClutch: 'Clutch',
        catElectrical: 'Electrical',
        catBattery: 'Battery',
        catFilters: 'Filters',
        catTyres: 'Tyres',
        catSuspension: 'Suspension',
        catAccessories: 'Accessories',
        catOther: 'Other',
        filterAllAvailability: 'All Stock',
        statusAvailable: 'Available',
        statusConfirm: 'Availability To Be Confirmed',
        disclaimerText: 'Contact shop for live stock &amp; pricing',
        noResultsTitle: 'Part not found in our online catalog.',
        noResultsDesc: 'Contact us directly — we keep additional stock at our shop and can source most parts quickly.',
        btnExploreMoreParts: 'View All Spare Parts',
        cantFindTitle: "Can't find your part?",
        cantFindDesc: 'Call or message us on WhatsApp with your vehicle model and part name.',
        reqKicker: 'Quick Enquiry',
        reqFormTitle: 'Request a Spare Part or Service',
        reqFormSub: 'Share your vehicle and part details. We will confirm availability via Call or WhatsApp.',
        lblYourName: 'Your Name *',
        lblMobileNumber: 'Mobile Number *',
        lblVehicleType: 'Vehicle Type *',
        lblVehicleBrand: 'Vehicle Brand',
        lblVehicleModel: 'Vehicle Model',
        lblPartName: 'Part Name / Service Required *',
        lblQuantity: 'Quantity',
        lblNotes: 'Additional Details',
        btnSendPartRequest: 'Submit Request',
        reqSuccessTitle: 'Request Received',
        reqSuccessMsg: 'Thank you. Our team has recorded your request and can confirm availability right away on WhatsApp or by phone.',
        aboutKicker: 'About Us',
        aboutHeading: 'Trusted Auto Workshop in Madhira',
        aboutSub: 'Wyra Road, Siripuram, Near Mallavaram Stage, Nemali X Road',
        aboutP1: 'Sai Srinivasa Automobiles serves riders, car owners, and farmers across Madhira with dependable two-wheeler repair, complete tractor mechanical works, and genuine spare parts for two-wheelers, four-wheelers, and tractors.',
        aboutTeamInfo: 'Led by proprietor RamBabu and supported by mechanic Veerababu, who handles complete tractor-related mechanical works, our shop focuses on honest pricing, reliable spares, and quick response over call and WhatsApp.',
        why1Title: 'Wide Spare Parts Stock',
        why1Desc: 'Filters, brake kits, clutches, oils, electricals, and tractor components ready to check.',
        why2Title: 'Two-Wheeler Repair',
        why2Desc: 'Routine servicing, tuning, brake, and clutch work for bikes and scooters.',
        why3Title: 'Complete Tractor Works',
        why3Desc: 'Engine, hydraulic, clutch, brake, and steering mechanical services.',
        why4Title: 'Direct Shop Support',
        why4Desc: 'Fast stock confirmation by calling or messaging 8790460012.',
        teamKicker: 'Our People',
        teamHeading: 'Meet Our Team',
        team1Role: 'Proprietor',
        team1Name: 'RamBabu',
        team1Desc: 'Oversees genuine spare parts supply, enquiries, and daily workshop operations.',
        specOwner1: 'Spare Parts Supply',
        specOwner2: 'Customer Enquiries',
        team2Role: 'Mechanic · Tractor Works',
        team2Name: 'Veerababu',
        team2Desc: 'Handles complete tractor mechanical works — engine, clutch, brake, hydraulics, and steering.',
        tyresKicker: 'Tyres &amp; Tubes',
        tyresHeading: 'Leading Tyre Brands Available',
        tyresDesc: 'Enquire for bike, scooter, car, and heavy-duty tractor tyres and inner tubes. Size availability and pricing are confirmed directly at the shop.',
        tyresCta: 'Check Tyre Size',
        specMech1: 'Tractor Engine &amp; Hydraulics',
        specMech2: 'Clutch &amp; Steering',
        team2InfoPhone: 'Info: 9949515518 (info only)',
        galleryKicker: 'Inside the Shop',
        galleryHeading: 'Workshop &amp; Spare Parts Gallery',
        gallerySub: 'Explore our spare parts stock, two-wheeler servicing, and tractor repair works.',
        galAll: 'All',
        galShop: 'Shop',
        galSpareParts: 'Spare Parts',
        galTwoWheeler: 'Two Wheeler',
        galTractor: 'Tractor',
        galItem1: 'Shop Counter &amp; Parts Shelves',
        galItem2: 'Four-Wheeler Spare Parts',
        galItem3: 'Two-Wheeler Maintenance',
        galItem4: 'Complete Tractor Works',
        galItem5: 'Oils &amp; Filters',
        galItem6: 'Tractor Hydraulic Service',
        galItem7: 'Brake Pads, Discs &amp; Clutch Kits',
        galItem8: 'Chains, Pistons &amp; Bearings',
        galItem9: 'Electrical, Batteries &amp; Suspension',
        faqKicker: 'Questions',
        faqHeading: 'Frequently Asked Questions',
        faqQ1: 'Do you provide car repairing?',
        faqA1: 'No. We supply four-wheeler spare parts only. Car repairing and servicing are not available.',
        faqQ2: 'Do you repair two-wheelers?',
        faqA2: 'Yes. Complete two-wheeler repairing, routine servicing, and spare parts are available.',
        faqQ3: 'Do you repair tractors?',
        faqA3: 'Yes. Complete tractor mechanical works — engine, clutch, brake, hydraulics, and electricals — are available.',
        faqQ4: 'How can I check spare part availability?',
        faqA4: 'Call or message 8790460012 on WhatsApp, or submit the request form above for quick confirmation.',
        contactKicker: 'Visit or Call Us',
        contactHeading: 'Contact &amp; Location',
        cntPrimaryPhone: 'Primary Contact (Call &amp; WhatsApp)',
        cntSecondaryInfo: 'Secondary information contact: 9949515518 (info only)',
        cntWaHeading: 'WhatsApp Enquiries',
        cntAddress: 'Address',
        cntHours: 'Working Hours',
        getDirections: 'Open in Google Maps',
        footerDesc: 'Two-wheeler repair services, genuine four-wheeler spare parts, and complete tractor mechanical works at Nemali X Road, Madhira.',
        footerServices: 'Services',
        footerQuickLinks: 'Navigate',
        footerContactInfo: 'Contact',
        modalCompatible: 'Compatible Models',
        modalDesc: 'Description',
        modalPrice: 'Price',
        modalStatus: 'Availability',
        modalRelatedTitle: 'Related Spare Parts',
        btnRequestThisPart: 'Request Part'
    },
    te: {
        navHome: 'హోమ్',
        navAbout: 'మా గురించి',
        navServices: 'సేవలు',
        navGallery: 'గ్యాలరీ',
        navContact: 'సంప్రదించండి',
        navSpareParts: 'అన్ని స్పేర్ పార్ట్స్',
        backToHome: 'హోమ్‌కు తిరిగి వెళ్ళండి',
        callNow: 'కాల్ చేయండి',
        whatsappUs: 'వాట్సాప్',
        heroLocation: 'నెమలి X రోడ్, మధిర',
        heroBrandEyebrow: 'సాయి శ్రీనివాస <span class="accent">ఆటోమొబైల్స్</span>',
        heroTitle: 'మీ వాహనం. <span class="accent">మా బాధ్యత.</span>',
        heroTagline: 'నాణ్యమైన పార్ట్స్. నమ్మకమైన సేవ. ప్రతిసారీ.',
        heroSubtitle: 'మధిర నెమలి X రోడ్‌లో రెండు చక్రాల వాహనాల రిపేరింగ్, నాలుగు చక్రాల వాహనాల స్పేర్ పార్ట్స్ (పార్ట్స్ మాత్రమే), మరియు పూర్తి ట్రాక్టర్ మెకానికల్ పనులు.',
        heroPillBike: 'టూ వీలర్ రిపేరింగ్ &amp; పార్ట్స్',
        heroPillCar: 'ఫోర్ వీలర్ పార్ట్స్ మాత్రమే',
        heroPillTractor: 'పూర్తి ట్రాక్టర్ పనులు',
        btnExploreServices: 'సేవలు చూడండి',
        heroHoursNote: 'ప్రతిరోజూ తెరిచి ఉంటుంది',
        btnExploreParts: '51 స్పేర్ పార్ట్స్ చూడండి',
        servicesKicker: 'మా సేవలు',
        servicesHeading: 'ఆటోమొబైల్ సేవలు &amp; స్పేర్ పార్ట్స్',
        servicesSub: 'టూ వీలర్ మరియు ట్రాక్టర్ రిపేరింగ్ సేవలతో పాటు కార్లు, బైకులు, ట్రాక్టర్ల జెన్యూన్ స్పేర్ పార్ట్స్.',
        card1Sub: 'రిపేరింగ్ &amp; స్పేర్ పార్ట్స్',
        card1Title: 'టూ వీలర్ రిపేరింగ్ సేవలు',
        card1Desc: 'అన్ని బైకులు మరియు స్కూటర్లకు ఇంజిన్ ట్యూనింగ్, బ్రేక్, క్లచ్, సాధారణ సర్వీసింగ్ మరియు స్పేర్ పార్ట్స్.',
        card2Sub: 'స్పేర్ పార్ట్స్ మాత్రమే',
        card2Title: 'ఫోర్ వీలర్ స్పేర్ పార్ట్స్',
        card2Desc: 'కార్ ఆయిల్ ఫిల్టర్లు, ఎయిర్ ఫిల్టర్లు, బ్రేక్ ప్యాడ్లు, బెల్టులు, ఎలక్ట్రికల్ పార్ట్స్ మరియు ఇంజిన్ ఆయిల్స్.',
        badgePartsOnly: 'స్పేర్ పార్ట్స్ మాత్రమే — కార్ రిపేరింగ్ లేదు.',
        card3Sub: 'మెకానికల్ పనులు &amp; స్పేర్స్',
        card3Title: 'ట్రాక్టర్ రిపేరింగ్ &amp; మెకానికల్ పనులు',
        card3Desc: 'పూర్తి ట్రాక్టర్ రిపేరింగ్, హైడ్రాలిక్, ఇంజిన్, క్లచ్, బ్రేక్ పనులు మరియు హెవీ డ్యూటీ స్పేర్ పార్ట్స్.',
        exploreParts: 'పార్ట్స్ చూడండి',
        btnBrowseCarParts: 'కార్ పార్ట్స్ చూడండి',
        exploreTractor: 'ట్రాక్టర్ పనులు చూడండి',
        tractorTag: 'ట్రాక్టర్ నిపుణులు',
        completeTractorWorksHeading: 'పూర్తి ట్రాక్టర్ పనులు',
        tractorWorksDesc: 'మహీంద్రా, జాన్ డీర్, స్వరాజ్, మెస్సీ ఫెర్గూసన్, సోనాలికా మరియు ఇతర ట్రాక్టర్ మోడళ్లకు అనుభవజ్ఞుడైన మెకానిక్ వీరబాబు ఆధ్వర్యంలో పూర్తి పనులు.',
        featEngine: 'ఇంజిన్ సంబంధిత పనులు',
        featClutch: 'క్లచ్ &amp; బ్రేక్ పనులు',
        featHydraulic: 'హైడ్రాలిక్ పనులు',
        featElectrical: 'ఎలక్ట్రికల్ పనులు',
        featSteering: 'స్టీరింగ్ &amp; సస్పెన్షన్',
        featTractorSpares: 'ట్రాక్టర్ స్పేర్ పార్ట్స్',
        btnRequestTractor: 'ట్రాక్టర్ సర్వీస్ అడగండి',
        catalogKicker: 'స్టాక్ వివరాలు',
        catalogHeading: 'స్పేర్ పార్ట్స్ క్యాటలాగ్',
        catalogSubtitle: 'బైకులు, కార్లు, ట్రాక్టర్ల స్పేర్ పార్ట్స్ వెతికి స్టాక్ వివరాలను షాప్ వద్ద నిర్ధారించుకోండి.',
        allPartsHeading: 'స్పేర్ పార్ట్స్ క్యాటలాగ్',
        allPartsSubtitle: 'రెండు చక్రాలు, నాలుగు చక్రాలు (పార్ట్స్ మాత్రమే), ట్రాక్టర్ల స్పేర్ పార్ట్స్ చూడండి. వివరాలకు 8790460012 కి కాల్ లేదా వాట్సాప్ చేయండి.',
        searchPlaceholder: 'స్పేర్ పార్ట్స్ వెతకండి...',
        filterAllVehicles: 'అన్ని వాహనాలు',
        filterTwoWheeler: 'టూ వీలర్',
        filterFourWheeler: 'ఫోర్ వీలర్',
        filterTractor: 'ట్రాక్టర్',
        filterAllCategories: 'అన్ని వర్గాలు',
        catEngine: 'ఇంజిన్',
        catBrake: 'బ్రేక్',
        catClutch: 'క్లచ్',
        catElectrical: 'ఎలక్ట్రికల్',
        catBattery: 'బ్యాటరీ',
        catFilters: 'ఫిల్టర్లు',
        catTyres: 'టైర్లు',
        catSuspension: 'సస్పెన్షన్',
        catAccessories: 'యాక్సెసరీస్',
        catOther: 'ఇతర',
        filterAllAvailability: 'అన్ని రకాలు',
        statusAvailable: 'అందుబాటులో ఉంది',
        statusConfirm: 'షాప్ వద్ద నిర్ధారణ అవసరం',
        disclaimerText: 'స్టాక్ &amp; ధర కోసం షాప్ ను సంప్రదించండి',
        noResultsTitle: 'ఆన్‌లైన్ క్యాటలాగ్‌లో ఈ పార్ట్ దొరకలేదు.',
        noResultsDesc: 'దయచేసి నేరుగా మమ్మల్ని సంప్రదించండి. షాప్ వద్ద అదనపు స్టాక్ ఉంది మరియు అవసరమైన పార్ట్ త్వరగా తెప్పించగలము.',
        btnExploreMoreParts: 'అన్ని స్పేర్ పార్ట్స్ చూడండి',
        cantFindTitle: 'మీకు కావలసిన పార్ట్ దొరకలేదా?',
        cantFindDesc: 'వాహనం మోడల్ మరియు పార్ట్ పేరుతో కాల్ లేదా వాట్సాప్ చేయండి.',
        reqKicker: 'త్వరిత విచారణ',
        reqFormTitle: 'స్పేర్ పార్ట్ లేదా సర్వీస్ అడగండి',
        reqFormSub: 'మీ వాహనం వివరాలు నమోదు చేయండి. కాల్ లేదా వాట్సాప్ ద్వారా వెంటనే సమాచారం అందిస్తాము.',
        lblYourName: 'మీ పేరు *',
        lblMobileNumber: 'మొబైల్ నెంబర్ *',
        lblVehicleType: 'వాహనం రకం *',
        lblVehicleBrand: 'వాహనం బ్రాండ్',
        lblVehicleModel: 'వాహనం మోడల్',
        lblPartName: 'కావలసిన పార్ట్ / సర్వీస్ పేరు *',
        lblQuantity: 'పరిమాణం',
        lblNotes: 'ఇతర వివరాలు',
        btnSendPartRequest: 'అభ్యర్థన పంపండి',
        reqSuccessTitle: 'అభ్యర్థన నమోదైంది',
        reqSuccessMsg: 'ధన్యవాదాలు. మీ అభ్యర్థన నమోదు చేయబడింది. వెంటనే వాట్సాప్ లేదా ఫోన్ ద్వారా స్టాక్ నిర్ధారించుకోవచ్చు.',
        aboutKicker: 'మా గురించి',
        aboutHeading: 'మధిరలో నమ్మకమైన ఆటో వర్క్‌షాప్',
        aboutSub: 'వైరా రోడ్, సిరిపురం, మల్లావరం స్టేజ్ దగ్గర, నెమలి X రోడ్',
        aboutP1: 'సాయి శ్రీనివాస ఆటోమొబైల్స్ మధిర ప్రాంతంలో నమ్మకమైన రెండు చక్రాల వాహనాల రిపేరింగ్, పూర్తి ట్రాక్టర్ మెకానికల్ పనులు, మరియు జెన్యూన్ స్పేర్ పార్ట్స్ అందిస్తోంది.',
        aboutTeamInfo: 'యజమాని రాంబాబు ఆధ్వర్యంలో, ట్రాక్టర్ మెకానికల్ పనులను చూసే మెకానిక్ వీరబాబు సహకారంతో నిజాయితీ ధరలు మరియు త్వరిత సేవలు అందిస్తున్నాము.',
        why1Title: 'విస్తృత స్పేర్ పార్ట్స్ స్టాక్',
        why1Desc: 'ఫిల్టర్లు, బ్రేక్ కిట్లు, క్లచ్, ఆయిల్స్, ఎలక్ట్రికల్ మరియు ట్రాక్టర్ పార్ట్స్.',
        why2Title: 'టూ వీలర్ రిపేరింగ్',
        why2Desc: 'బైకులు మరియు స్కూటర్లకు సర్వీసింగ్, ట్యూనింగ్, బ్రేక్, క్లచ్ పనులు.',
        why3Title: 'పూర్తి ట్రాక్టర్ పనులు',
        why3Desc: 'ఇంజిన్, హైడ్రాలిక్, క్లచ్, బ్రేక్ మరియు స్టీరింగ్ మెకానికల్ సేవలు.',
        why4Title: 'త్వరిత ఫోన్ సపోర్ట్',
        why4Desc: '8790460012 కి కాల్ లేదా వాట్సాప్ చేసి వెంటనే స్టాక్ తెలుసుకోండి.',
        teamKicker: 'మా బృందం',
        teamHeading: 'మా టీమ్ ను కలవండి',
        team1Role: 'యజమాని',
        team1Name: 'రాంబాబు',
        team1Desc: 'స్పేర్ పార్ట్స్ సరఫరా, కస్టమర్ విచారణలు మరియు షాప్ నిర్వహణ పర్యవేక్షిస్తారు.',
        specOwner1: 'స్పేర్ పార్ట్స్ సరఫరా',
        specOwner2: 'కస్టమర్ విచారణలు',
        team2Role: 'మెకానిక్ · ట్రాక్టర్ పనులు',
        team2Name: 'వీరబాబు',
        team2Desc: 'ఇంజిన్, క్లచ్, బ్రేక్, హైడ్రాలిక్స్ మరియు స్టీరింగ్ సహా పూర్తి ట్రాక్టర్ పనులు నిర్వహిస్తారు.',
        tyresKicker: 'టైర్లు &amp; ట్యూబ్‌లు',
        tyresHeading: 'ప్రముఖ బ్రాండ్ల టైర్లు అందుబాటులో',
        tyresDesc: 'బైక్, స్కూటర్, కార్ మరియు ట్రాక్టర్ టైర్లు మరియు ట్యూబ్‌ల కోసం విచారించండి. సైజు మరియు ధర షాప్ వద్ద నిర్ధారణ అవుతాయి.',
        tyresCta: 'టైర్ సైజు అడగండి',
        specMech1: 'ట్రాక్టర్ ఇంజిన్ &amp; హైడ్రాలిక్స్',
        specMech2: 'క్లచ్ &amp; స్టీరింగ్',
        team2InfoPhone: 'సమాచారం: 9949515518 (సమాచారం మాత్రమే)',
        galleryKicker: 'షాప్ లోపల',
        galleryHeading: 'వర్క్‌షాప్ &amp; స్పేర్ పార్ట్స్ గ్యాలరీ',
        gallerySub: 'మా స్పేర్ పార్ట్స్ స్టాక్, టూ వీలర్ సర్వీసింగ్ మరియు ట్రాక్టర్ పనుల ఫోటోలు.',
        galAll: 'అన్నీ',
        galShop: 'షాప్',
        galSpareParts: 'స్పేర్ పార్ట్స్',
        galTwoWheeler: 'టూ వీలర్',
        galTractor: 'ట్రాక్టర్',
        galItem1: 'షాప్ కౌంటర్ &amp; పార్ట్స్ షెల్ఫులు',
        galItem2: 'ఫోర్ వీలర్ స్పేర్ పార్ట్స్',
        galItem3: 'టూ వీలర్ మెయింటెనెన్స్',
        galItem4: 'పూర్తి ట్రాక్టర్ పనులు',
        galItem5: 'ఆయిల్స్ &amp; ఫిల్టర్లు',
        galItem6: 'ట్రాక్టర్ హైడ్రాలిక్ సర్వీస్',
        galItem7: 'బ్రేక్ ప్యాడ్స్, డిస్కులు &amp; క్లచ్ కిట్లు',
        galItem8: 'చైన్స్, పిస్టన్లు &amp; బేరింగ్స్',
        galItem9: 'ఎలక్ట్రికల్, బ్యాటరీలు &amp; సస్పెన్షన్',
        faqKicker: 'ప్రశ్నలు',
        faqHeading: 'తరచుగా అడిగే ప్రశ్నలు',
        faqQ1: 'మీరు కార్ రిపేరింగ్ చేస్తారా?',
        faqA1: 'లేదు. మేము నాలుగు చక్రాల వాహనాల స్పేర్ పార్ట్స్ మాత్రమే అందిస్తాము. కార్ రిపేరింగ్ లేదు.',
        faqQ2: 'టూ వీలర్ రిపేరింగ్ చేస్తారా?',
        faqA2: 'అవును. రెండు చక్రాల వాహనాలకు పూర్తి రిపేరింగ్, సర్వీసింగ్ మరియు స్పేర్ పార్ట్స్ అందుబాటులో ఉన్నాయి.',
        faqQ3: 'ట్రాక్టర్ రిపేరింగ్ చేస్తారా?',
        faqA3: 'అవును. ఇంజిన్, క్లచ్, బ్రేక్, హైడ్రాలిక్ మరియు ఎలక్ట్రికల్ సహా పూర్తి ట్రాక్టర్ పనులు చేస్తాము.',
        faqQ4: 'స్పేర్ పార్ట్ లభ్యత ఎలా తెలుసుకోవాలి?',
        faqA4: '8790460012 కి కాల్ లేదా వాట్సాప్ చేయండి, లేదా పై ఫారమ్ ద్వారా అభ్యర్థన పంపండి.',
        contactKicker: 'సందర్శించండి లేదా కాల్ చేయండి',
        contactHeading: 'సంప్రదింపు &amp; చిరునామా',
        cntPrimaryPhone: 'ప్రధాన సంప్రదింపు (కాల్ &amp; వాట్సాప్)',
        cntSecondaryInfo: 'అదనపు సమాచార నెంబర్: 9949515518 (సమాచారం కోసం మాత్రమే)',
        cntWaHeading: 'వాట్సాప్ విచారణలు',
        cntAddress: 'చిరునామా',
        cntHours: 'పని సమయాలు',
        getDirections: 'గూగుల్ మ్యాప్స్‌లో తెరవండి',
        footerDesc: 'నెమలి X రోడ్, మధిరలో రెండు చక్రాల వాహనాల రిపేరింగ్, నాలుగు చక్రాల వాహనాల స్పేర్ పార్ట్స్ మరియు పూర్తి ట్రాక్టర్ పనులు.',
        footerServices: 'సేవలు',
        footerQuickLinks: 'లింకులు',
        footerContactInfo: 'సంప్రదించండి',
        modalCompatible: 'సరిపోయే మోడళ్ళు',
        modalDesc: 'వివరాలు',
        modalPrice: 'ధర',
        modalStatus: 'లభ్యత',
        modalRelatedTitle: 'సంబంధిత స్పేర్ పార్ట్స్',
        btnRequestThisPart: 'ఈ పార్ట్ అడగండి'
    }
};

// --------------------------------------------------------------------------
// INITIALIZATION
// --------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    try {
        const savedLang = localStorage.getItem('sai_lang');
        if (savedLang === 'en' || savedLang === 'te') {
            currentLang = savedLang;
        }
    } catch (_) {
        /* ignore storage errors */
    }

    const urlParams = new URLSearchParams(window.location.search);
    const vehicleParam = urlParams.get('vehicle');
    const searchParam = urlParams.get('search');
    const vehicleSelect = document.getElementById('vehicleFilter');
    const searchInput = document.getElementById('searchInput');
    if (vehicleParam && vehicleSelect) vehicleSelect.value = vehicleParam;
    if (searchParam && searchInput) searchInput.value = searchParam;

    updateLanguageToggleUI();
    applyTranslations();
    updateLiveShopStatus();
    initHeroSlideshow();
    loadSpareParts();
    initNavigationSpy();
    initBackToTop();

    setInterval(updateLiveShopStatus, 60000);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closePartModal();
            closeLightbox();
        }
    });
});

// --------------------------------------------------------------------------
// CINEMATIC HERO SLIDESHOW CONTROLLER (SWIPE + REDUCED-MOTION SAFE)
// --------------------------------------------------------------------------
function initHeroSlideshow() {
    const hero = document.getElementById('home');
    const slides = Array.from(document.querySelectorAll('#heroSlideshow .hero-slide'));
    const dots = Array.from(document.querySelectorAll('#heroDots .hero-dot'));
    const captionEl = document.getElementById('heroSlideCaption');
    const prevBtn = document.getElementById('heroPrevBtn');
    const nextBtn = document.getElementById('heroNextBtn');
    if (!hero || slides.length < 2) return;

    let current = 0;
    let timer = null;
    const INTERVAL_MS = 5500;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function showSlide(targetIdx) {
        const nextIdx = (targetIdx + slides.length) % slides.length;
        if (nextIdx === current) return;

        const prevIdx = current;
        slides.forEach((s, i) => {
            s.classList.remove('active', 'prev');
            if (i === prevIdx) s.classList.add('prev');
        });
        slides[nextIdx].classList.add('active');
        current = nextIdx;

        dots.forEach((d, i) => d.classList.toggle('active', i === current));
        if (captionEl) {
            captionEl.textContent = slides[current].getAttribute('data-caption') || '';
        }
    }

    function startAuto() {
        stopAuto();
        if (reducedMotion) return;
        timer = setInterval(() => showSlide(current + 1), INTERVAL_MS);
    }

    function stopAuto() {
        if (timer) {
            clearInterval(timer);
            timer = null;
        }
    }

    dots.forEach(dot => {
        dot.addEventListener('click', () => {
            const idx = parseInt(dot.getAttribute('data-slide'), 10);
            if (!Number.isNaN(idx)) {
                showSlide(idx);
                startAuto();
            }
        });
    });

    if (prevBtn) prevBtn.addEventListener('click', () => { showSlide(current - 1); startAuto(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { showSlide(current + 1); startAuto(); });

    hero.addEventListener('mouseenter', stopAuto);
    hero.addEventListener('mouseleave', startAuto);

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopAuto();
        else startAuto();
    });

    // Touch swipe support on mobile
    let touchStartX = 0;
    hero.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches[0]) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    hero.addEventListener('touchend', (e) => {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 48) {
            showSlide(dx < 0 ? current + 1 : current - 1);
            startAuto();
        }
    }, { passive: true });

    startAuto();
}

// --------------------------------------------------------------------------
// SHOP OPEN / CLOSED STATUS (7:30 AM – 8:30 PM)
// --------------------------------------------------------------------------
function updateLiveShopStatus() {
    const liveStatusText = document.getElementById('liveStatusText');
    if (!liveStatusText) return;

    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const isOpen = currentMins >= 7 * 60 + 30 && currentMins < 20 * 60 + 30;

    liveStatusText.className = isOpen ? 'status-text-open tabular-nums' : 'status-text-closed tabular-nums';
    if (isOpen) {
        liveStatusText.textContent = currentLang === 'te'
            ? 'తెరిచి ఉంది · 7:30 AM – 8:30 PM'
            : 'Open Now · 7:30 AM – 8:30 PM';
    } else {
        liveStatusText.textContent = currentLang === 'te'
            ? 'మూసివేయబడింది · 7:30 AM కి తెరుస్తుంది'
            : 'Closed Now · Opens 7:30 AM';
    }
}

// --------------------------------------------------------------------------
// LANGUAGE SWITCHER
// --------------------------------------------------------------------------
function switchLanguage(lang) {
    if (lang !== 'en' && lang !== 'te') return;
    currentLang = lang;
    try {
        localStorage.setItem('sai_lang', lang);
    } catch (_) {
        /* ignore */
    }
    updateLanguageToggleUI();
    applyTranslations();
    updateLiveShopStatus();
    populateCategoryOptions();
    applyFilters();
}

function updateLanguageToggleUI() {
    document.querySelectorAll('.lang-en-btn').forEach(btn => {
        btn.classList.toggle('active', currentLang === 'en');
    });
    document.querySelectorAll('.lang-te-btn').forEach(btn => {
        btn.classList.toggle('active', currentLang === 'te');
    });
}

function applyTranslations() {
    const dict = translations[currentLang];
    if (!dict) return;

    document.documentElement.lang = currentLang;
    document.body.classList.toggle('lang-te', currentLang === 'te');

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[key]) el.innerHTML = dict[key];
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (dict[key]) el.setAttribute('placeholder', dict[key]);
    });
}

// --------------------------------------------------------------------------
// SPARE PARTS API & CATALOG RENDERING
// --------------------------------------------------------------------------
function normalizePartFromApi(item) {
    if (!item) return null;
    return {
        id: String(item.id ?? item.part_id ?? ''),
        name: item.name ?? item.part_name ?? 'Spare Part',
        teluguName: item.telugu_name ?? item.teluguName ?? '',
        vehicle: item.vehicle_type ?? item.vehicleType ?? item.vehicle ?? 'Two Wheeler',
        category: item.category ?? 'Other',
        price: item.price ?? 'Contact Shop',
        availability: item.availability ?? 'Available',
        compatible: item.compatible_models ?? item.compatibleModels ?? item.compatible ?? '',
        desc: item.description ?? item.desc ?? '',
        image: item.image_url ?? item.imageUrl ?? item.image ?? ''
    };
}

function renderCatalogSkeleton() {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;
    const isHome = document.body.classList.contains('page-home');
    const count = isHome ? 8 : 12;
    grid.classList.remove('hidden');
    grid.innerHTML = Array.from({ length: count }, () => `
        <div class="part-skeleton" aria-hidden="true">
            <div class="skeleton-box skeleton-img"></div>
            <div class="skeleton-body">
                <div class="skeleton-box skeleton-line short"></div>
                <div class="skeleton-box skeleton-line long"></div>
            </div>
        </div>
    `).join('');
}

function updateVehicleChipCounts() {
    const set = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(val);
    };
    set('chipCountAll', sparePartsData.length);
    set('chipCountBike', sparePartsData.filter(p => p.vehicle === 'Two Wheeler').length);
    set('chipCountCar', sparePartsData.filter(p => p.vehicle === 'Four Wheeler').length);
    set('chipCountTractor', sparePartsData.filter(p => p.vehicle === 'Tractor').length);
}

function syncVehicleChips(vehicleVal) {
    document.querySelectorAll('.vehicle-chip').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-vehicle') === vehicleVal);
    });
}

function populateCategoryOptions() {
    const catSelect = document.getElementById('categoryFilter');
    if (!catSelect) return;
    const vehicleVal = document.getElementById('vehicleFilter')?.value || 'All';
    const prevVal = catSelect.value || 'All';

    const scoped = vehicleVal === 'All'
        ? sparePartsData
        : sparePartsData.filter(p => p.vehicle === vehicleVal);

    const uniqueCats = Array.from(new Set(scoped.map(p => p.category).filter(Boolean))).sort();
    const allLabel = currentLang === 'te' ? 'అన్ని వర్గాలు' : 'All Categories';

    catSelect.innerHTML = `<option value="All">${escapeHtml(allLabel)}</option>` +
        uniqueCats.map(cat => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('');

    if (prevVal !== 'All' && uniqueCats.includes(prevVal)) {
        catSelect.value = prevVal;
    } else {
        catSelect.value = 'All';
    }
}

async function loadSpareParts() {
    renderCatalogSkeleton();
    try {
        const response = await fetch(`${API_BASE}/parts`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            cache: 'no-store'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        const apiParts = Array.isArray(payload)
            ? payload
            : (Array.isArray(payload.parts) ? payload.parts : (Array.isArray(payload.data) ? payload.data : []));
        sparePartsData = apiParts.map(normalizePartFromApi).filter(p => p && p.id);
        if (sparePartsData.length === 0) sparePartsData = fallbackSparePartsData;
    } catch (_) {
        sparePartsData = fallbackSparePartsData;
    }
    updateVehicleChipCounts();
    populateCategoryOptions();
    syncVehicleChips(document.getElementById('vehicleFilter')?.value || 'All');
    applyFilters();
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderCatalogGrid(partsList) {
    const grid = document.getElementById('productsGrid');
    const countEl = document.getElementById('resultsCount');
    const noResults = document.getElementById('noResultsCard');
    if (!grid) return;

    const isHomepage = document.body.classList.contains('page-home');
    const searchVal = (document.getElementById('searchInput')?.value || '').trim();
    const vehicleVal = document.getElementById('vehicleFilter')?.value || 'All';
    const categoryVal = document.getElementById('categoryFilter')?.value || 'All';
    const hasActiveFilter = Boolean(searchVal || vehicleVal !== 'All' || categoryVal !== 'All');

    let items = partsList;
    if (isHomepage && !hasActiveFilter) {
        // Featured homepage preview: exactly 8 iconic spare parts (3 Two-Wheeler, 3 Four-Wheeler, 2 Tractor)
        const FEATURED_HOME_IDS = ['1', '6', '19', '21', '23', '34', '40', '47'];
        const picked = [];
        const usedIds = new Set();
        for (const fid of FEATURED_HOME_IDS) {
            const found = partsList.find(p => String(p.id) === fid);
            if (found && !usedIds.has(String(found.id))) {
                picked.push(found);
                usedIds.add(String(found.id));
            }
        }
        if (picked.length < 8) {
            const remaining = partsList.filter(p => !usedIds.has(String(p.id)));
            for (const p of remaining) {
                if (picked.length >= 8) break;
                picked.push(p);
                usedIds.add(String(p.id));
            }
        }
        items = picked.slice(0, 8);
    }

    if (countEl) {
        if (isHomepage && !hasActiveFilter) {
            countEl.textContent = currentLang === 'te'
                ? `${partsList.length} భాగాలలో ${items.length} చూపిస్తున్నాము`
                : `Showing ${items.length} of ${partsList.length} parts`;
        } else {
            countEl.textContent = currentLang === 'te'
                ? `చూపిస్తున్న భాగాలు: ${items.length}`
                : `Showing ${items.length} ${items.length === 1 ? 'part' : 'parts'}`;
        }
    }

    if (items.length === 0) {
        grid.innerHTML = '';
        grid.classList.add('hidden');
        if (noResults) noResults.classList.remove('hidden');
        return;
    }

    grid.classList.remove('hidden');
    if (noResults) noResults.classList.add('hidden');

    grid.innerHTML = items.map(item => {
        const displayName = (currentLang === 'te' && item.teluguName) ? item.teluguName : item.name;
        const metaClass = item.vehicle === 'Tractor' ? 'tractor' : (item.vehicle === 'Four Wheeler' ? 'car' : '');
        const vehicleLabel = currentLang === 'te'
            ? (item.vehicle === 'Four Wheeler' ? 'ఫోర్ వీలర్' : item.vehicle === 'Tractor' ? 'ట్రాక్టర్' : 'టూ వీలర్')
            : item.vehicle;
        const statusText = currentLang === 'te' ? 'షాప్ వద్ద నిర్ధారణ అవసరం' : 'Availability To Be Confirmed';
        const fallbackType = item.vehicle.toLowerCase().includes('tractor')
            ? 'tractor'
            : (item.vehicle.toLowerCase().includes('four') ? 'car' : 'bike');
        const safeId = escapeHtml(item.id);
        const safeImg = escapeHtml(item.image || getVehicleSVG(fallbackType));
        const safeTitle = escapeHtml(displayName);
        const jsPartName = escapeHtml(item.name.replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
        const jsVehicle = escapeHtml(item.vehicle.replace(/'/g, "\\'"));

        return `
            <article class="part-card">
                <div class="part-media">
                    <img src="${safeImg}" alt="${safeTitle}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src=getVehicleSVG('${fallbackType}');">
                </div>
                <div class="part-body">
                    <span class="part-meta-line ${metaClass}">${escapeHtml(vehicleLabel)} · ${escapeHtml(item.category)}</span>
                    <h3 class="part-title">${safeTitle}</h3>
                    <span class="part-status">${escapeHtml(statusText)}</span>
                </div>
                <div class="part-actions">
                    <button type="button" class="part-btn" onclick="openPartModal('${safeId}')">${currentLang === 'te' ? 'వివరాలు' : 'Details'}</button>
                    <button type="button" class="part-btn part-btn-primary" onclick="prefillFormForPart('${jsPartName}', '${jsVehicle}')">${currentLang === 'te' ? 'అడగండి' : 'Request'}</button>
                </div>
            </article>
        `;
    }).join('');
}

function applyFilters() {
    const searchInput = document.getElementById('searchInput');
    const clearBtn = document.getElementById('searchClearBtn');
    const searchVal = (searchInput?.value || '').toLowerCase().trim();
    if (clearBtn) clearBtn.classList.toggle('hidden', !searchVal);

    const vehicleVal = document.getElementById('vehicleFilter')?.value || 'All';
    const categoryVal = document.getElementById('categoryFilter')?.value || 'All';

    syncVehicleChips(vehicleVal);

    const filtered = sparePartsData.filter(item => {
        const matchesSearch = !searchVal ||
            (item.name && item.name.toLowerCase().includes(searchVal)) ||
            (item.teluguName && item.teluguName.toLowerCase().includes(searchVal)) ||
            (item.vehicle && item.vehicle.toLowerCase().includes(searchVal)) ||
            (item.category && item.category.toLowerCase().includes(searchVal)) ||
            (item.compatible && item.compatible.toLowerCase().includes(searchVal)) ||
            (item.desc && item.desc.toLowerCase().includes(searchVal));

        const matchesVehicle = vehicleVal === 'All' || item.vehicle === vehicleVal;
        const matchesCategory = categoryVal === 'All' || item.category === categoryVal;

        return matchesSearch && matchesVehicle && matchesCategory;
    });

    renderCatalogGrid(filtered);
}

function handleSearchInput() {
    applyFilters();
}

function clearSearchInput() {
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
    }
    applyFilters();
}

function onVehicleSelectChange() {
    populateCategoryOptions();
    applyFilters();
}

function filterByVehicle(vehicleType, shouldScroll = true) {
    const select = document.getElementById('vehicleFilter');
    if (select) {
        select.value = vehicleType;
        populateCategoryOptions();
        applyFilters();
    }
    if (shouldScroll) {
        const catalog = document.getElementById('catalog');
        if (catalog) {
            catalog.scrollIntoView({ behavior: 'smooth' });
        }
    }
}

// --------------------------------------------------------------------------
// PART DETAILS MODAL & RELATED SPARE PARTS
// --------------------------------------------------------------------------
function renderRelatedParts(part) {
    const section = document.getElementById('modalRelatedSection');
    const grid = document.getElementById('modalRelatedGrid');
    if (!section || !grid) return;

    const sameVehicleSameCat = sparePartsData.filter(p => p.id !== part.id && p.vehicle === part.vehicle && p.category === part.category);
    const sameVehicleOther = sparePartsData.filter(p => p.id !== part.id && p.vehicle === part.vehicle && p.category !== part.category);
    const related = [...sameVehicleSameCat, ...sameVehicleOther].slice(0, 4);

    if (related.length === 0) {
        section.classList.add('hidden');
        grid.innerHTML = '';
        return;
    }

    grid.innerHTML = related.map(item => {
        const title = (currentLang === 'te' && item.teluguName) ? item.teluguName : item.name;
        const safeId = escapeHtml(item.id);
        const safeTitle = escapeHtml(title);
        const safeImg = escapeHtml(item.image || getVehicleSVG('part'));
        return `
            <button type="button" class="related-card" onclick="openPartModal('${safeId}')">
                <div class="related-card-img">
                    <img src="${safeImg}" alt="${safeTitle}" loading="lazy">
                </div>
                <div class="related-card-body">
                    <span class="related-card-cat">${escapeHtml(item.category)}</span>
                    <span class="related-card-name">${safeTitle}</span>
                </div>
            </button>
        `;
    }).join('');

    section.classList.remove('hidden');
}

function openPartModal(partId) {
    const part = sparePartsData.find(p => String(p.id) === String(partId));
    if (!part) return;
    activeModalPart = part;

    const modal = document.getElementById('partModal');
    if (!modal) return;

    const fallbackType = part.vehicle.toLowerCase().includes('tractor')
        ? 'tractor'
        : (part.vehicle.toLowerCase().includes('four') ? 'car' : 'bike');
    const modalImg = document.getElementById('modalPartImg');
    if (modalImg) modalImg.src = part.image || getVehicleSVG(fallbackType);

    const setEl = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };

    setEl('modalPartTitle', (currentLang === 'te' && part.teluguName) ? part.teluguName : part.name);
    setEl('modalVehicleBadge', part.vehicle);
    setEl('modalCategoryBadge', part.category);
    setEl('modalCompatibleText', part.compatible || 'All standard models');
    setEl('modalDescText', part.desc || '');
    setEl('modalAvailabilityBadge', currentLang === 'te' ? 'షాప్ వద్ద నిర్ధారణ అవసరం' : 'Availability To Be Confirmed');

    const priceEl = modal.querySelector('.price-val');
    if (priceEl) {
        priceEl.textContent = part.price && part.price !== 'Contact Shop'
            ? part.price
            : (currentLang === 'te' ? 'షాప్ ను సంప్రదించండి' : 'Contact Shop');
    }

    const waText = encodeURIComponent(
        `Hello Sai Srinivasa Automobiles,\nI would like to enquire about: ${part.name} (${part.vehicle}). Please confirm availability and price.`
    );
    const waBtn = document.getElementById('modalWaBtn');
    if (waBtn) waBtn.href = `${WHATSAPP_BASE}?text=${waText}`;

    renderRelatedParts(part);

    const modalCard = modal.querySelector('.modal-card');
    if (modalCard) modalCard.scrollTop = 0;

    modal.classList.remove('hidden');
}

function closePartModal() {
    const modal = document.getElementById('partModal');
    if (modal) modal.classList.add('hidden');
}

function requestFromModal() {
    if (!activeModalPart) return;
    closePartModal();
    prefillFormForPart(activeModalPart.name, activeModalPart.vehicle);
}

// --------------------------------------------------------------------------
// REQUEST FORM (SAVES TO API + OFFERS DIRECT WHATSAPP 8790460012)
// --------------------------------------------------------------------------
function showRequestFeedback(msg) {
    const el = document.getElementById('requestFeedback');
    if (!el) return;
    if (!msg) {
        el.textContent = '';
        el.classList.add('hidden');
    } else {
        el.textContent = msg;
        el.classList.remove('hidden');
    }
}

async function handleFormSubmit(event) {
    event.preventDefault();
    showRequestFeedback('');

    const getVal = id => (document.getElementById(id)?.value || '').trim();
    const name = getVal('reqName');
    const phone = getVal('reqPhone');
    const cleanPhone = phone.replace(/\D/g, '');
    const vehicle = getVal('reqVehicleType') || 'Two Wheeler';
    const brand = getVal('reqBrand');
    const model = getVal('reqModel');
    const partName = getVal('reqPartName');
    const qty = parseInt(getVal('reqQuantity'), 10) || 1;
    const notes = getVal('reqNotes');

    if (!name) {
        showRequestFeedback(currentLang === 'te' ? 'దయచేసి మీ పేరును నమోదు చేయండి.' : 'Please enter your name.');
        return;
    }
    if (cleanPhone.length !== 10) {
        showRequestFeedback(currentLang === 'te' ? 'దయచేసి 10 అంకెల మొబైల్ నెంబర్ నమోదు చేయండి.' : 'Please enter a valid 10-digit mobile number.');
        return;
    }
    if (!partName) {
        showRequestFeedback(currentLang === 'te' ? 'దయచేసి కావలసిన పార్ట్ లేదా సర్వీస్ పేరును నమోదు చేయండి.' : 'Please enter the part name or service required.');
        return;
    }

    const form = document.getElementById('partRequestForm');
    const submitBtn = form?.querySelector("button[type='submit']");
    const originalHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = currentLang === 'te' ? 'పంపుతోంది...' : 'Submitting...';
    }

    try {
        const response = await fetch(`${API_BASE}/requests/spare-part`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                customerName: name,
                mobileNumber: cleanPhone,
                partName,
                vehicleType: vehicle,
                vehicleModel: `${brand} ${model}`.trim() || 'General',
                brand,
                quantity: qty,
                description: notes
            })
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
            showRequestFeedback(data.error || (currentLang === 'te' ? 'అభ్యర్థనను సేవ్ చేయలేకపోయాము. దయచేసి మళ్ళీ ప్రయత్నించండి.' : 'Could not save your request right now. Please call or WhatsApp 8790460012.'));
            return;
        }

        const requestId = data.requestId || 'REQ-NEW';
        const message = [
            'SPARE PART / SERVICE REQUEST',
            'Sai Srinivasa Automobiles',
            `Reference: ${requestId}`,
            `Name: ${name}`,
            `Mobile: ${cleanPhone}`,
            `Vehicle: ${vehicle}`,
            brand || model ? `Brand/Model: ${`${brand} ${model}`.trim()}` : null,
            `Part / Service: ${partName}`,
            `Quantity: ${qty}`,
            notes ? `Notes: ${notes}` : null
        ].filter(Boolean).join('\n');

        const waLink = document.getElementById('successWaLink');
        if (waLink) waLink.href = `${WHATSAPP_BASE}?text=${encodeURIComponent(message)}`;

        const idEl = document.getElementById('successReqId');
        if (idEl) idEl.textContent = `#${String(requestId).replace(/^#/, '')}`;

        if (form) form.classList.add('hidden');
        const successBox = document.getElementById('requestSuccessBox');
        if (successBox) {
            successBox.classList.remove('hidden');
            successBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    } catch (_) {
        showRequestFeedback(currentLang === 'te'
            ? 'కనెక్షన్ సమస్య. దయచేసి నేరుగా 8790460012 కి కాల్ లేదా వాట్సాప్ చేయండి.'
            : 'Connection error. Please call or WhatsApp 8790460012 directly.');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalHtml;
        }
    }
}

function resetRequestSuccessBox() {
    const form = document.getElementById('partRequestForm');
    const successBox = document.getElementById('requestSuccessBox');
    if (form) {
        form.reset();
        form.classList.remove('hidden');
    }
    if (successBox) successBox.classList.add('hidden');
    showRequestFeedback('');
}

function prefillFormForPart(partName, vehicleType) {
    resetRequestSuccessBox();
    const section = document.getElementById('request-part');
    if (section) {
        section.scrollIntoView({ behavior: 'smooth' });
        const partInput = document.getElementById('reqPartName');
        const vehicleSelect = document.getElementById('reqVehicleType');
        if (partInput) partInput.value = partName;
        if (vehicleSelect && vehicleType) {
            if (vehicleType.includes('Two')) vehicleSelect.value = 'Two Wheeler';
            else if (vehicleType.includes('Four')) vehicleSelect.value = 'Four Wheeler';
            else if (vehicleType.includes('Tractor')) vehicleSelect.value = 'Tractor';
        }
    }
}

function prefillService(vehicleType, serviceName) {
    resetRequestSuccessBox();
    const section = document.getElementById('request-part');
    if (section) section.scrollIntoView({ behavior: 'smooth' });
    const vehicleSelect = document.getElementById('reqVehicleType');
    const partInput = document.getElementById('reqPartName');
    if (vehicleSelect) vehicleSelect.value = vehicleType;
    if (partInput) partInput.value = serviceName;
}

// --------------------------------------------------------------------------
// GALLERY FILTER & LIGHTBOX
// --------------------------------------------------------------------------
function filterGallery(category, clickedTab) {
    document.querySelectorAll('.gallery-tab').forEach(tab => tab.classList.remove('active'));
    if (clickedTab) clickedTab.classList.add('active');

    document.querySelectorAll('.gallery-item').forEach(item => {
        const cat = item.getAttribute('data-category');
        item.style.display = (category === 'all' || cat === category) ? '' : 'none';
    });
}

function openLightbox(element) {
    const img = element.querySelector('img');
    const caption = element.querySelector('.gallery-caption span');
    const modal = document.getElementById('lightboxModal');
    if (!img || !modal) return;
    document.getElementById('lightboxImg').src = img.src;
    document.getElementById('lightboxCaption').textContent = caption ? caption.textContent : '';
    modal.classList.remove('hidden');
}

function closeLightbox() {
    const modal = document.getElementById('lightboxModal');
    if (modal) modal.classList.add('hidden');
}

// --------------------------------------------------------------------------
// FAQ ACCORDION
// --------------------------------------------------------------------------
function toggleFaq(btn) {
    const item = btn.closest('.faq-item');
    if (!item) return;
    const isActive = item.classList.contains('active');
    document.querySelectorAll('.faq-item').forEach(el => el.classList.remove('active'));
    if (!isActive) item.classList.add('active');
}

// --------------------------------------------------------------------------
// NAVIGATION SCROLL-SPY (MOBILE BOTTOM BAR + DESKTOP TOP NAV)
// --------------------------------------------------------------------------
function initNavigationSpy() {
    if (!document.body.classList.contains('page-home')) return;

    const sectionIds = ['home', 'services', 'about', 'gallery', 'contact'];
    const sections = sectionIds
        .map(id => document.getElementById(id))
        .filter(Boolean);

    if (sections.length === 0) return;

    const navLinks = document.querySelectorAll('[data-section]');

    const setActive = (activeId) => {
        navLinks.forEach(link => {
            link.classList.toggle('active', link.getAttribute('data-section') === activeId);
        });
    };

    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const id = link.getAttribute('data-section');
            if (id) setActive(id);
        });
    });

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter(entry => entry.isIntersecting)
                    .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
                if (visible.length > 0) {
                    setActive(visible[0].target.id);
                }
            },
            {
                rootMargin: '-25% 0px -55% 0px',
                threshold: [0.1, 0.3, 0.6]
            }
        );

        sections.forEach(sec => observer.observe(sec));
    }
}

// --------------------------------------------------------------------------
// BACK TO TOP
// --------------------------------------------------------------------------
function initBackToTop() {
    const btn = document.getElementById('backToTopBtn');
    if (!btn) return;
    window.addEventListener('scroll', () => {
        btn.classList.toggle('visible', window.scrollY > 420);
    }, { passive: true });
}

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --------------------------------------------------------------------------
// SVG FALLBACK GENERATORS (ZERO BROKEN IMAGES)
// --------------------------------------------------------------------------
function getVehicleSVG(type = 'part') {
    const t = String(type).toLowerCase();
    const accent = t.includes('car') ? '#dc2626' : (t.includes('tractor') ? '#15803d' : '#111827');
    const label = t.includes('car') ? 'Four-Wheeler Spare Part' : (t.includes('tractor') ? 'Tractor Service & Parts' : 'Two-Wheeler Service & Parts');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
        <rect width="400" height="300" fill="#eef0f4"/>
        <circle cx="200" cy="126" r="44" fill="${accent}"/>
        <path d="M188 126h24M200 114v24" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
        <text x="200" y="205" font-family="Outfit, sans-serif" font-size="16" font-weight="700" fill="#111827" text-anchor="middle">Sai Srinivasa Automobiles</text>
        <text x="200" y="228" font-family="DM Sans, sans-serif" font-size="13" fill="#4b5563" text-anchor="middle">${label}</text>
    </svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function getGallerySVG(label = 'Workshop') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
        <rect width="400" height="300" fill="#171c25"/>
        <text x="200" y="142" font-family="Outfit, sans-serif" font-size="18" font-weight="700" fill="#f9fafb" text-anchor="middle">${label}</text>
        <text x="200" y="168" font-family="DM Sans, sans-serif" font-size="13" fill="#a1a9b8" text-anchor="middle">Sai Srinivasa Automobiles</text>
    </svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
