'use strict';

require('dotenv').config();

// MOCKED — in-memory database adapter replacing mssql/msnodesqlv8 for linux-x64 compatibility.
// Data is stored in memory and resets when the container sleeps/restarts.
console.warn('[AI Studio] SQL Server (mssql/msnodesqlv8) not available — using in-memory mock database.');

const sql = {
    Int: 'Int',
    NVarChar: () => 'NVarChar',
    DateTime2: 'DateTime2',
    MAX: 'MAX'
};

const now = () => new Date().toISOString();

const IMG = {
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

function makePart(id, name, telugu_name, vehicle_type, category, compatible_models, description, image_url) {
    const ts = now();
    return {
        id,
        name,
        telugu_name,
        vehicle_type,
        category,
        compatible_models,
        description,
        price: 'Contact Shop',
        availability: 'Confirm with Shop',
        image_url,
        created_at: ts,
        updated_at: ts
    };
}

const store = {
    users: [],
    password_reset_tokens: [],
    spare_parts: [
        // --- TWO-WHEELER PARTS (20) ---
        makePart(1, 'Brake Pads', 'బ్రేక్ ప్యాడ్స్', 'Two Wheeler', 'Brake',
            'Hero Splendor, Honda Shine, Bajaj Pulsar, TVS Apache, Activa, Access',
            'Disc brake pads offering reliable stopping grip and controlled heat dissipation for daily riding.',
            IMG.brakePads),
        makePart(2, 'Brake Shoes', 'బ్రేక్ షూస్', 'Two Wheeler', 'Brake',
            'Hero HF Deluxe, Passion, Honda Activa, TVS Jupiter, Bajaj Platina',
            'Front and rear drum brake shoes engineered for smooth, quiet braking on commuter bikes and scooters.',
            IMG.brakeShoes),
        makePart(3, 'Clutch Plates', 'క్లచ్ ప్లేట్స్', 'Two Wheeler', 'Clutch',
            'Hero Splendor, Pulsar 150/180, Honda Unicorn, TVS Raider, Apache',
            'Heat-resistant friction clutch plates for clean gear shifts and consistent engine pickup.',
            IMG.clutchPlates),
        makePart(4, 'Clutch Cables', 'క్లచ్ కేబుల్స్', 'Two Wheeler', 'Cables',
            'Hero, Bajaj, Honda, TVS, Yamaha & Suzuki commuter models',
            'Low-friction inner-wired clutch cables designed for smooth lever action and long service life.',
            IMG.clutchCable),
        makePart(5, 'Accelerator Cables', 'యాక్సిలరేటర్ కేబుల్స్', 'Two Wheeler', 'Cables',
            'Honda Activa, Dio, TVS Jupiter, Hero Splendor, Bajaj Pulsar',
            'Responsive throttle cables built to resist stretching and weather wear in daily city and highway rides.',
            IMG.accelCable),
        makePart(6, 'Chains and Sprockets', 'చైన్ & స్ప్రోకెట్ కిట్', 'Two Wheeler', 'Drivetrain',
            'Hero Splendor/Passion, Bajaj Pulsar, TVS Apache, Honda Shine/Unicorn',
            'Matched roller drive chain and hardened front/rear sprocket kits for smooth power delivery.',
            IMG.chainSprocket),
        makePart(7, 'Air Filters', 'ఎయిర్ ఫిల్టర్లు', 'Two Wheeler', 'Filters',
            'Honda Activa/Shine, Hero Splendor/Maestro, TVS Jupiter, Bajaj Pulsar',
            'Pleated micro-mesh air filters keeping dust and road grit out of the engine intake.',
            IMG.airFilter),
        makePart(8, 'Oil Filters', 'ఆయిల్ ఫిల్టర్లు', 'Two Wheeler', 'Filters',
            'Bajaj Pulsar/Discover, TVS Apache, Honda Unicorn, Yamaha FZ',
            'Engine oil filter elements trapping fine metal particles to protect bearings and cylinder walls.',
            IMG.oilFilter),
        makePart(9, 'Spark Plugs', 'స్పార్క్ ప్లగ్స్', 'Two Wheeler', 'Electrical',
            'Most 100cc–200cc bikes and scooters (Hero, Honda, TVS, Bajaj, Yamaha)',
            'Consistent ignition spark plugs supporting easy cold starts and efficient fuel combustion.',
            IMG.sparkPlugs),
        makePart(10, 'Batteries', 'బ్యాటరీలు', 'Two Wheeler', 'Battery',
            'Self-start motorcycles and gearless scooters (4Ah, 5Ah, 7Ah, 9Ah)',
            'Maintenance-free 12V two-wheeler batteries for dependable starting power. Confirm size at shop.',
            IMG.battery),
        makePart(11, 'Bulbs', 'హెడ్‌లైట్ & టెయిల్ బల్బులు', 'Two Wheeler', 'Electrical',
            'Standard halogen and LED sockets for commuter bikes and scooters',
            'Replacement headlight, tail light, and instrument panel bulbs for clear night visibility.',
            IMG.bulbs),
        makePart(12, 'Indicators', 'ఇండికేటర్లు', 'Two Wheeler', 'Electrical',
            'Hero, Honda, Bajaj, TVS, Royal Enfield & scooter turn lamps',
            'Front and rear turn signal indicator assemblies with durable amber/clear lenses.',
            IMG.indicators),
        makePart(13, 'Mirrors', 'సైడ్ మిర్రర్లు', 'Two Wheeler', 'Body & Controls',
            'Left and right rear-view mirrors for bikes and scooters',
            'Wide-angle vibration-resistant rear-view mirrors for safer traffic awareness.',
            IMG.mirrors),
        makePart(14, 'Levers', 'క్లచ్ & బ్రేక్ లీవర్లు', 'Two Wheeler', 'Body & Controls',
            'Hero, Honda, Bajaj, TVS, Yamaha handlebar lever sets',
            'Durable aluminum brake and clutch levers built for comfortable grip and exact fitment.',
            IMG.levers),
        makePart(15, 'Bearings', 'బేరింగ్స్', 'Two Wheeler', 'Bearings',
            'Wheel hub, steering stem, crankshaft & engine shaft bearings',
            'Precision sealed steel ball bearings reducing friction and wobble across wheel and engine assemblies.',
            IMG.bearings),
        makePart(16, 'Piston Kits', 'పిస్టన్ కిట్లు', 'Two Wheeler', 'Engine',
            'Popular 100cc–150cc two-wheeler engine rebuild sizes',
            'Complete aluminum piston, pin, circlip, and ring kits for restoring engine compression.',
            IMG.pistonKit),
        makePart(17, 'Engine Gaskets', 'ఇంజిన్ గ్యాస్కెట్లు', 'Two Wheeler', 'Engine',
            'Hero, Honda, Bajaj, TVS single-cylinder engine overhaul kits',
            'Full and top-end gasket sets engineered for oil-tight sealing during engine servicing.',
            IMG.engineGaskets),
        makePart(18, 'Suspension Components', 'సస్పెన్షన్ విడిభాగాలు', 'Two Wheeler', 'Suspension',
            'Front fork oil seals, fork tubes, rear shock absorbers & bushes',
            'Replacement suspension parts restoring ride comfort and road stability over rough surfaces.',
            IMG.shockAbsorber),
        makePart(19, 'Tyres and Tubes', 'టైర్లు & ట్యూబ్‌లు', 'Two Wheeler', 'Tyres',
            'Front and rear tube-type & tubeless scooter and bike sizes',
            'High-grip tyres and durable butyl inner tubes suited for rural and highway roads.',
            IMG.tyresTubes),
        makePart(20, 'Electrical Components', 'ఎలక్ట్రికల్ విడిభాగాలు', 'Two Wheeler', 'Electrical',
            'Regulator rectifiers, CDI/ECU units, ignition coils, switches & relays',
            'Essential electrical replacement parts for charging, ignition, horn, and lighting circuits.',
            IMG.electrical),

        // --- FOUR-WHEELER SPARE PARTS (16 — PARTS ONLY) ---
        makePart(21, 'Brake Pads and Discs', 'కార్ బ్రేక్ ప్యాడ్స్ & డిస్కులు', 'Four Wheeler', 'Brake',
            'Maruti Suzuki, Hyundai, Tata, Mahindra, Honda & Toyota passenger cars',
            'Front/rear brake pad sets and ventilated brake discs. Spare parts only — car repairing not offered.',
            IMG.brakeDiscPads),
        makePart(22, 'Clutch Kits', 'కార్ క్లచ్ కిట్లు', 'Four Wheeler', 'Clutch',
            'Swift, Dzire, WagonR, i10, i20, Tiago, Bolero & popular hatchbacks/sedans',
            'Matched clutch disc, pressure plate, and release bearing kits. Spare parts only.',
            IMG.clutchPressure),
        makePart(23, 'Air Filters', 'కార్ ఎయిర్ ఫిల్టర్లు', 'Four Wheeler', 'Filters',
            'Petrol and diesel passenger cars & utility vehicles',
            'OEM-grade pleated air filters maintaining clean airflow for engine performance. Spare parts only.',
            IMG.airFilter),
        makePart(24, 'Oil Filters', 'కార్ ఆయిల్ ఫిల్టర్లు', 'Four Wheeler', 'Filters',
            'Maruti, Hyundai, Tata, Mahindra, Ford, Honda & Toyota engines',
            'Spin-on and cartridge oil filters engineered for clean engine lubrication. Spare parts only.',
            IMG.oilFilter),
        makePart(25, 'Fuel Filters', 'కార్ ఫ్యూయల్ ఫిల్టర్లు', 'Four Wheeler', 'Filters',
            'Diesel and petrol four-wheeler fuel injection systems',
            'High-efficiency fuel filters protecting injectors and pumps from moisture and debris. Spare parts only.',
            IMG.fuelFilter),
        makePart(26, 'Engine Mounts', 'ఇంజిన్ మౌంట్లు', 'Four Wheeler', 'Engine',
            'Popular hatchback, sedan, and MUV models',
            'Rubber-to-metal engine and gearbox mounts reducing cabin vibration and engine movement. Spare parts only.',
            IMG.engineMount),
        makePart(27, 'Belts', 'కార్ బెల్టులు (V-బెల్ట్ / టైమింగ్)', 'Four Wheeler', 'Belts',
            'Alternator, AC, serpentine, fan & timing belt replacements',
            'Reinforced EPDM drive and timing belts for reliable accessory and engine timing operation. Spare parts only.',
            IMG.driveBelts),
        makePart(28, 'Bearings', 'కార్ బేరింగ్స్', 'Four Wheeler', 'Bearings',
            'Wheel hub bearings, alternator, tensioner & clutch release bearings',
            'Precision-ground automotive bearings supporting quiet, low-friction rotation. Spare parts only.',
            IMG.bearings),
        makePart(29, 'Spark Plugs', 'కార్ స్పార్క్ ప్లగ్స్', 'Four Wheeler', 'Electrical',
            'Petrol passenger cars (Maruti, Hyundai, Honda, Tata, Toyota)',
            'Copper and iridium-tip spark plug replacements for smooth idling and ignition. Spare parts only.',
            IMG.sparkPlugs),
        makePart(30, 'Suspension Components', 'కార్ సస్పెన్షన్ విడిభాగాలు', 'Four Wheeler', 'Suspension',
            'Lower arms, ball joints, link rods, bushes & stabilizer components',
            'Heavy-duty underbody suspension parts maintaining wheel alignment and ride balance. Spare parts only.',
            IMG.suspensionArm),
        makePart(31, 'Shock Absorbers', 'షాక్ అబ్జార్బర్లు', 'Four Wheeler', 'Suspension',
            'Front MacPherson struts and rear hydraulic/gas shock absorbers',
            'Damping struts and shock absorbers built for smooth handling across uneven roads. Spare parts only.',
            IMG.shockAbsorber),
        makePart(32, 'Steering Components', 'స్టీరింగ్ విడిభాగాలు', 'Four Wheeler', 'Steering',
            'Tie rod ends, rack ends, steering boots & power steering parts',
            'Accurate steering linkage components restoring responsive vehicle control. Spare parts only.',
            IMG.steeringParts),
        makePart(33, 'Radiator Components', 'రేడియేటర్ విడిభాగాలు', 'Four Wheeler', 'Cooling',
            'Radiator caps, cooling fan motors, hoses, thermostats & coolant tanks',
            'Cooling system replacement parts helping prevent engine overheating. Spare parts only.',
            IMG.radiator),
        makePart(34, 'Batteries', 'కార్ బ్యాటరీలు', 'Four Wheeler', 'Battery',
            '12V petrol and diesel passenger vehicle battery ratings',
            'Sealed automotive starting batteries for reliable cranking power. Confirm Ah rating at shop.',
            IMG.battery),
        makePart(35, 'Electrical Components', 'కార్ ఎలక్ట్రికల్ విడిభాగాలు', 'Four Wheeler', 'Electrical',
            'Relays, fuses, sensors, switches, bulbs, wiper motors & horn sets',
            'Reliable electrical spare parts for lighting, ignition, and cabin controls. Spare parts only.',
            IMG.electrical),
        makePart(36, 'Engine Gaskets', 'కార్ ఇంజిన్ గ్యాస్కెట్లు', 'Four Wheeler', 'Engine',
            'Cylinder head gaskets, valve cover gaskets, sump & manifold seals',
            'Multi-layer steel and composite gaskets ensuring leak-free engine seals. Spare parts only.',
            IMG.engineGaskets),

        // --- TRACTOR PARTS (15) ---
        makePart(37, 'Clutch Plates', 'ట్రాక్టర్ క్లచ్ ప్లేట్స్', 'Tractor', 'Clutch',
            'Mahindra, John Deere, Swaraj, Massey Ferguson, Sonalika, Eicher',
            'Heavy-duty single and dual-stage tractor clutch plates for high torque agricultural field work.',
            IMG.clutchPlates),
        makePart(38, 'Pressure Plates', 'ప్రెషర్ ప్లేట్స్', 'Tractor', 'Clutch',
            'Mahindra 275/575, Swaraj 744, Massey Ferguson, John Deere, Sonalika',
            'Balanced clutch pressure plate assemblies designed for heavy trailer pulling and ploughing loads.',
            IMG.clutchPressure),
        makePart(39, 'Brake Components', 'ట్రాక్టర్ బ్రేక్ విడిభాగాలు', 'Tractor', 'Brake',
            'Oil-immersed brake discs, brake shoes, actuators & linkage kits',
            'Reliable stopping parts engineered for wet and dry tractor braking systems.',
            IMG.tractorBrake),
        makePart(40, 'Hydraulic Components', 'ట్రాక్టర్ హైడ్రాలిక్ విడిభాగాలు', 'Tractor', 'Hydraulics',
            'Hydraulic pumps, lift cover kits, control valves, seals & O-rings',
            'Heavy-duty hydraulic components supporting smooth implement lifting and draft control.',
            IMG.tractorHyd),
        makePart(41, 'Steering Components', 'ట్రాక్టర్ స్టీరింగ్ విడిభాగాలు', 'Tractor', 'Steering',
            'Spindles, drag links, tie rod ends, power steering cylinders & kits',
            'Rugged mechanical and power steering components built for demanding field terrain.',
            IMG.steeringParts),
        makePart(42, 'Engine Filters', 'ట్రాక్టర్ ఇంజిన్ ఫిల్టర్లు', 'Tractor', 'Filters',
            'Air, oil, primary/secondary diesel & hydraulic tractor filter elements',
            'Heavy-duty filtration elements safeguarding diesel tractor engines in dusty farm conditions.',
            IMG.fuelFilter),
        makePart(43, 'Pistons', 'ట్రాక్టర్ పిస్టన్లు', 'Tractor', 'Engine',
            'Leading Indian & utility diesel tractor engine series',
            'High-strength diesel engine pistons designed for endurance under sustained heavy loads.',
            IMG.pistonKit),
        makePart(44, 'Rings', 'ట్రాక్టర్ పిస్టన్ రింగులు', 'Tractor', 'Engine',
            'Compression and oil-control piston ring sets for tractor engines',
            'Precision-matched engine ring sets maintaining combustion seal and reducing oil consumption.',
            IMG.pistonRings),
        makePart(45, 'Bearings', 'ట్రాక్టర్ బేరింగ్స్', 'Tractor', 'Bearings',
            'Axle, gearbox, wheel hub, differential & PTO shaft bearings',
            'Heavy-load tapered roller and ball bearings suited for agricultural machinery stresses.',
            IMG.bearings),
        makePart(46, 'Gaskets', 'ట్రాక్టర్ గ్యాస్కెట్లు', 'Tractor', 'Engine',
            'Head gaskets, overhaul kits, oil sump & hydraulic housing gaskets',
            'High-pressure diesel engine and transmission sealing gasket sets.',
            IMG.engineGaskets),
        makePart(47, 'Water Pumps', 'ట్రాక్టర్ వాటర్ పంపులు', 'Tractor', 'Cooling',
            'Mahindra, Swaraj, John Deere, Massey Ferguson & Sonalika models',
            'Cast-iron and precision-impeller coolant water pumps preventing overheating during long hours.',
            IMG.waterPump),
        makePart(48, 'Radiator Components', 'ట్రాక్టర్ రేడియేటర్ విడిభాగాలు', 'Tractor', 'Cooling',
            'Radiator hoses, pressure caps, cooling fans, cores & thermostats',
            'Durable tractor cooling system spares built to perform in peak summer farming seasons.',
            IMG.radiator),
        makePart(49, 'Electrical Components', 'ట్రాక్టర్ ఎలక్ట్రికల్ విడిభాగాలు', 'Tractor', 'Electrical',
            'Starter motors, alternators, solenoids, switches, lamps & wiring',
            'Rugged 12V electrical replacements supporting tractor ignition and field lighting.',
            IMG.electrical),
        makePart(50, 'Belts', 'ట్రాక్టర్ ఫ్యాన్ & డ్రైవ్ బెల్టులు', 'Tractor', 'Belts',
            'Fan belts, alternator belts & heavy-duty auxiliary V-belts',
            'Heat- and dust-resistant drive belts sized for major tractor engine layouts.',
            IMG.driveBelts),
        makePart(51, 'Transmission Components', 'ట్రాక్టర్ ట్రాన్స్‌మిషన్ విడిభాగాలు', 'Tractor', 'Transmission',
            'Gear shafts, synchro rings, PTO couplings, oil seals & crown wheels',
            'Precision drivetrain and gearbox spare parts supporting smooth multi-speed tractor operation.',
            IMG.transmissionGears)
    ],
    spare_part_requests: []
};

const counters = {
    users: 1,
    password_reset_tokens: 1,
    spare_parts: 52,
    spare_part_requests: 1001
};

function normalizeLike(pattern) {
    if (pattern == null) return '';
    return String(pattern).replace(/^%|%$/g, '').toLowerCase();
}

function includesLike(value, needle) {
    if (value == null) return false;
    return String(value).toLowerCase().includes(needle);
}

function executeQuery(rawQuery, params) {
    const q = rawQuery.replace(/\s+/g, ' ').trim();
    const ql = q.toLowerCase();

    // ensureTables check
    if (ql.includes("object_id('dbo.spare_parts'")) {
        return { recordset: [], rowsAffected: [0] };
    }

    // --- DASHBOARD STATS ---
    if (ql.includes('as customerinquiries') && ql.includes('as totalpartscatalogued')) {
        const reqs = store.spare_part_requests;
        const parts = store.spare_parts;
        return {
            recordset: [{
                customerInquiries: reqs.length,
                pendingInquiries: reqs.filter(r => r.status === 'Pending').length,
                contactedInquiries: reqs.filter(r => r.status === 'Contacted').length,
                availableInquiries: reqs.filter(r => r.status === 'Available').length,
                completedInquiries: reqs.filter(r => r.status === 'Completed').length,
                tractorWorksQueue: reqs.filter(r => r.vehicle_type === 'Tractor' && (r.status === 'Pending' || r.status === 'Contacted')).length,
                totalPartsCatalogued: parts.length,
                availableParts: parts.filter(p => p.availability === 'Available').length
            }],
            rowsAffected: [1]
        };
    }

    // --- USERS TABLE ---
    if (ql.includes('from users') || ql.includes('into users') || ql.includes('update users')) {
        if (ql.startsWith('select count(*) as ownercount from users')) {
            const count = store.users.filter(u => u.role === 'owner').length;
            return { recordset: [{ ownerCount: count }], rowsAffected: [1] };
        }

        if (ql.startsWith('insert into users')) {
            const exists = store.users.some(u => u.username.toLowerCase() === String(params.username || '').toLowerCase());
            if (exists) {
                const err = new Error('Violation of UNIQUE KEY constraint. Username is already taken.');
                err.number = 2627;
                throw err;
            }
            const ts = now();
            const user = {
                id: counters.users++,
                name: params.name,
                username: params.username,
                email: params.email || null,
                password_hash: params.password_hash,
                role: 'owner',
                created_at: ts,
                updated_at: ts
            };
            store.users.push(user);
            return { recordset: [{ id: user.id }], rowsAffected: [1] };
        }

        if (ql.includes('where (username = @username or email = @username)')) {
            const needle = String(params.username || '').toLowerCase();
            const user = store.users.find(
                u => u.role === 'owner' && (
                    u.username.toLowerCase() === needle ||
                    (u.email && u.email.toLowerCase() === needle)
                )
            );
            return { recordset: user ? [{ ...user }] : [], rowsAffected: [user ? 1 : 0] };
        }

        if (ql.includes('where username = @newusername and id != @id')) {
            const needle = String(params.newUsername || '').toLowerCase();
            const found = store.users.find(u => u.username.toLowerCase() === needle && u.id !== Number(params.id));
            return { recordset: found ? [{ id: found.id }] : [], rowsAffected: [found ? 1 : 0] };
        }

        if (ql.includes('where lower(email) = @email')) {
            const needle = String(params.email || '').toLowerCase();
            const user = store.users.find(u => u.role === 'owner' && u.email && u.email.toLowerCase() === needle);
            return { recordset: user ? [{ id: user.id, name: user.name, email: user.email }] : [], rowsAffected: [user ? 1 : 0] };
        }

        if (ql.startsWith('select top 1') && ql.includes('where id = @id')) {
            const user = store.users.find(u => u.id === Number(params.id) && u.role === 'owner');
            return { recordset: user ? [{ ...user }] : [], rowsAffected: [user ? 1 : 0] };
        }

        if (ql.startsWith('update users set name = @name')) {
            const user = store.users.find(u => u.id === Number(params.id) && u.role === 'owner');
            if (!user) return { recordset: [], rowsAffected: [0] };
            user.name = params.name;
            user.email = params.email || null;
            user.updated_at = now();
            return { recordset: [], rowsAffected: [1] };
        }

        if (ql.startsWith('update users set username = @newusername')) {
            const user = store.users.find(u => u.id === Number(params.id) && u.role === 'owner');
            if (!user) return { recordset: [], rowsAffected: [0] };
            user.username = params.newUsername;
            user.updated_at = now();
            return { recordset: [], rowsAffected: [1] };
        }

        if (ql.startsWith('update users set password_hash = @newpasswordhash')) {
            const user = store.users.find(u => u.id === Number(params.id) && u.role === 'owner');
            if (!user) return { recordset: [], rowsAffected: [0] };
            user.password_hash = params.newPasswordHash;
            user.updated_at = now();
            return { recordset: [], rowsAffected: [1] };
        }

        if (ql.startsWith('update users set password_hash = @hash')) {
            const user = store.users.find(u => u.id === Number(params.id) && u.role === 'owner');
            if (!user) return { recordset: [], rowsAffected: [0] };
            user.password_hash = params.hash;
            user.updated_at = now();
            return { recordset: [], rowsAffected: [1] };
        }
    }

    // --- PASSWORD RESET TOKENS ---
    if (ql.includes('password_reset_tokens')) {
        if (ql.startsWith('delete from password_reset_tokens')) {
            const before = store.password_reset_tokens.length;
            store.password_reset_tokens = store.password_reset_tokens.filter(
                t => !(t.user_id === Number(params.user_id) && t.used_at == null)
            );
            return { recordset: [], rowsAffected: [before - store.password_reset_tokens.length] };
        }

        if (ql.startsWith('insert into password_reset_tokens')) {
            const rec = {
                id: counters.password_reset_tokens++,
                user_id: Number(params.user_id),
                token_hash: params.token_hash,
                expires_at: params.expires_at instanceof Date ? params.expires_at.toISOString() : params.expires_at,
                attempts: 0,
                used_at: null,
                created_at: now()
            };
            store.password_reset_tokens.push(rec);
            return { recordset: [{ id: rec.id }], rowsAffected: [1] };
        }

        if (ql.includes('where user_id = @user_id and used_at is null')) {
            const matches = store.password_reset_tokens
                .filter(t => t.user_id === Number(params.user_id) && t.used_at == null)
                .sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
            return { recordset: matches.length ? [{ ...matches[0] }] : [], rowsAffected: [matches.length ? 1 : 0] };
        }

        if (ql.includes('where id = @id and user_id = @user_id')) {
            const rec = store.password_reset_tokens.find(
                t => t.id === Number(params.id) && t.user_id === Number(params.user_id)
            );
            return { recordset: rec ? [{ ...rec }] : [], rowsAffected: [rec ? 1 : 0] };
        }

        if (ql.includes('set used_at = sysutcdatetime() where id = @id')) {
            const rec = store.password_reset_tokens.find(t => t.id === Number(params.id));
            if (!rec) return { recordset: [], rowsAffected: [0] };
            rec.used_at = now();
            return { recordset: [], rowsAffected: [1] };
        }

        if (ql.includes('set attempts = attempts + 1 where id = @id')) {
            const rec = store.password_reset_tokens.find(t => t.id === Number(params.id));
            if (!rec) return { recordset: [], rowsAffected: [0] };
            rec.attempts += 1;
            return { recordset: [], rowsAffected: [1] };
        }
    }

    // --- SPARE PARTS TABLE ---
    if (ql.includes('dbo.spare_parts')) {
        if (ql.startsWith('insert into dbo.spare_parts')) {
            const ts = now();
            const part = {
                id: counters.spare_parts++,
                name: params.name,
                telugu_name: params.telugu_name || null,
                vehicle_type: params.vehicle_type,
                category: params.category || 'Other',
                compatible_models: params.compatible_models || null,
                description: params.description || null,
                price: params.price || 'Contact Shop',
                availability: params.availability || 'Available',
                image_url: params.image_url || null,
                created_at: ts,
                updated_at: ts
            };
            store.spare_parts.push(part);
            return { recordset: [{ id: part.id }], rowsAffected: [1] };
        }

        if (ql.startsWith('update dbo.spare_parts')) {
            const part = store.spare_parts.find(p => p.id === Number(params.id));
            if (!part) return { recordset: [], rowsAffected: [0] };
            part.name = params.name;
            part.telugu_name = params.telugu_name || null;
            part.vehicle_type = params.vehicle_type;
            part.category = params.category || 'Other';
            part.compatible_models = params.compatible_models || null;
            part.description = params.description || null;
            part.price = params.price || 'Contact Shop';
            part.availability = params.availability || 'Available';
            part.image_url = params.image_url || null;
            part.updated_at = now();
            return { recordset: [], rowsAffected: [1] };
        }

        if (ql.startsWith('delete from dbo.spare_parts')) {
            const idx = store.spare_parts.findIndex(p => p.id === Number(params.id));
            if (idx === -1) return { recordset: [], rowsAffected: [0] };
            store.spare_parts.splice(idx, 1);
            return { recordset: [], rowsAffected: [1] };
        }

        if (ql.includes('where id = @id')) {
            const part = store.spare_parts.find(p => p.id === Number(params.id));
            return { recordset: part ? [{ ...part }] : [], rowsAffected: [part ? 1 : 0] };
        }

        // SELECT list with optional vehicle_type & search filters
        let rows = [...store.spare_parts];
        if (params.vehicle_type) {
            rows = rows.filter(p => p.vehicle_type === params.vehicle_type);
        }
        if (params.search) {
            const needle = normalizeLike(params.search);
            rows = rows.filter(p =>
                includesLike(p.name, needle) ||
                includesLike(p.telugu_name, needle) ||
                includesLike(p.category, needle) ||
                includesLike(p.compatible_models, needle) ||
                includesLike(p.description, needle)
            );
        }
        rows.sort((a, b) => (b.created_at > a.created_at ? 1 : b.created_at < a.created_at ? -1 : b.id - a.id));
        return { recordset: rows.map(r => ({ ...r })), rowsAffected: [rows.length] };
    }

    // --- SPARE PART REQUESTS TABLE ---
    if (ql.includes('dbo.spare_part_requests')) {
        if (ql.startsWith('insert into dbo.spare_part_requests')) {
            const ts = now();
            const rec = {
                id: counters.spare_part_requests++,
                customer_name: params.customer_name,
                mobile_number: params.mobile_number,
                part_name: params.part_name,
                vehicle_type: params.vehicle_type,
                vehicle_model: params.vehicle_model || null,
                quantity: Number(params.quantity) || 1,
                description: params.description || null,
                image_url: params.image_url || null,
                status: 'Pending',
                created_at: ts,
                updated_at: ts
            };
            store.spare_part_requests.push(rec);
            return { recordset: [{ id: rec.id }], rowsAffected: [1] };
        }

        if (ql.includes('as pendingcount') && ql.includes('as totalcount')) {
            const reqs = store.spare_part_requests;
            return {
                recordset: [{
                    pendingCount: reqs.filter(r => r.status === 'Pending').length,
                    contactedCount: reqs.filter(r => r.status === 'Contacted').length,
                    availableCount: reqs.filter(r => r.status === 'Available').length,
                    notAvailableCount: reqs.filter(r => r.status === 'Not Available').length,
                    completedCount: reqs.filter(r => r.status === 'Completed').length,
                    cancelledCount: reqs.filter(r => r.status === 'Cancelled').length,
                    totalCount: reqs.length
                }],
                rowsAffected: [1]
            };
        }

        if (ql.startsWith('update dbo.spare_part_requests')) {
            const rec = store.spare_part_requests.find(r => r.id === Number(params.id));
            if (!rec) return { recordset: [], rowsAffected: [0] };
            rec.status = params.status;
            rec.updated_at = now();
            return { recordset: [], rowsAffected: [1] };
        }

        if (ql.startsWith('delete from dbo.spare_part_requests')) {
            const idx = store.spare_part_requests.findIndex(r => r.id === Number(params.id));
            if (idx === -1) return { recordset: [], rowsAffected: [0] };
            store.spare_part_requests.splice(idx, 1);
            return { recordset: [], rowsAffected: [1] };
        }

        if (ql.includes('where id = @id')) {
            const rec = store.spare_part_requests.find(r => r.id === Number(params.id));
            return { recordset: rec ? [{ ...rec }] : [], rowsAffected: [rec ? 1 : 0] };
        }

        let rows = [...store.spare_part_requests];
        if (params.status) {
            rows = rows.filter(r => r.status === params.status);
        }
        if (params.vehicle_type) {
            rows = rows.filter(r => r.vehicle_type === params.vehicle_type);
        }
        if (params.search) {
            const needle = normalizeLike(params.search);
            rows = rows.filter(r =>
                includesLike(r.customer_name, needle) ||
                includesLike(r.mobile_number, needle) ||
                includesLike(r.part_name, needle) ||
                includesLike(r.vehicle_model, needle) ||
                includesLike(r.id, needle)
            );
        }
        rows.sort((a, b) => (b.created_at > a.created_at ? 1 : b.created_at < a.created_at ? -1 : b.id - a.id));
        return { recordset: rows.map(r => ({ ...r })), rowsAffected: [rows.length] };
    }

    return { recordset: [], rowsAffected: [0] };
}

class MockRequest {
    constructor() {
        this.params = {};
    }
    input(name, typeOrValue, value) {
        this.params[name] = arguments.length === 2 ? typeOrValue : value;
        return this;
    }
    async query(sqlQuery) {
        return executeQuery(sqlQuery, this.params);
    }
}

const mockPool = {
    request() {
        return new MockRequest();
    },
    close: async () => {}
};

const poolPromise = Promise.resolve(mockPool);

module.exports = {
    sql,
    poolPromise
};
