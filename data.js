// SOPAN v13 — Full India States & UTs District Database, Modern Ordered Exam Catalog,
// 7 Website Themes, 30-Tier Leagues (up to 15,000+ Elo), 108 Store Items (8 Categories incl. Exam Themes & Card Styles),
// Daily/Weekly/Co-op Quests, FSRS/SM-2 Spaced Repetition, 100 Official JEE Chapters & 100 Clearly Tagged AI Pacers.

export const CAMPAIGN_START = '2026-11-30';
export const JEE_PACE_SEC_PER_Q = 144;

export const WEBSITE_THEMES = [
  { id: 'light',    name: 'White & Sky Blue', desc: 'Fresh bright study palette',      swatches: ['#f4f9ff', '#0284c7'] },
  { id: 'dark',     name: 'Midnight Sky',     desc: 'Deep navy & sky blue dark mode',  swatches: ['#07111e', '#38bdf8'] },
  { id: 'obsidian', name: 'Pure Obsidian',    desc: 'OLED pitch black & crisp blue',   swatches: ['#000000', '#0ea5e9'] },
  { id: 'mint',     name: 'Mint Focus',       desc: 'Crisp white & calm emerald',      swatches: ['#f2fbf7', '#059669'] },
  { id: 'indigo',   name: 'Slate Indigo',     desc: 'Modern cool slate & indigo',      swatches: ['#f5f6ff', '#4f46e5'] },
  { id: 'paper',    name: 'Warm Paper',       desc: 'Low-glare cream for long reads',  swatches: ['#faf7f0', '#1d4ed8'] },
  { id: 'graphite', name: 'Cyber Graphite',   desc: 'Matte charcoal & focus green',    swatches: ['#0d0f10', '#22c55e'] }
];

export const STAGE_PRESETS = [
  'Class 10', 'Class 11', 'Class 12', 'Dropper',
  '1st Year', '2nd Year', '3rd Year', 'Final Year',
  'Repeater / Final Attempt', 'Working / Self-Paced'
];

export const ATTEMPT_PRESETS = [
  { id: 'jan-2027', label: 'Jan 2027', prepEnd: '2027-01-10', examDate: '2027-01-20' },
  { id: 'apr-2027', label: 'Apr 2027', prepEnd: '2027-03-22', examDate: '2027-04-02' },
  { id: 'may-2027', label: 'May 2027', prepEnd: '2027-04-20', examDate: '2027-05-02' },
  { id: 'jun-2027', label: 'Jun 2027', prepEnd: '2027-06-05', examDate: '2027-06-20' },
  { id: 'sep-2027', label: 'Sep 2027', prepEnd: '2027-09-01', examDate: '2027-09-15' },
  { id: 'nov-2027', label: 'Nov 2027', prepEnd: '2027-11-15', examDate: '2027-11-28' },
  { id: 'jan-2028', label: 'Jan 2028', prepEnd: '2028-01-10', examDate: '2028-01-22' },
  { id: 'may-2028', label: 'May 2028', prepEnd: '2028-04-20', examDate: '2028-05-05' }
];

export const DAILY_LOGIN_REWARDS = [
  { day: 1, coins: 20,  levelXp: 25,  elo: 2,  label: 'Day 1 Check-In' },
  { day: 2, coins: 30,  levelXp: 35,  elo: 3,  label: 'Day 2 Momentum' },
  { day: 3, coins: 45,  levelXp: 50,  elo: 5,  label: 'Day 3 Rhythm' },
  { day: 4, coins: 60,  levelXp: 65,  elo: 6,  label: 'Day 4 Focus' },
  { day: 5, coins: 80,  levelXp: 85,  elo: 8,  label: 'Day 5 Discipline' },
  { day: 6, coins: 100, levelXp: 110, elo: 10, label: 'Day 6 Surge' },
  { day: 7, coins: 160, levelXp: 180, elo: 18, label: 'Day 7 Chest' }
];

export const STREAK_MILESTONES = [
  { days: 3,  coins: 50,   elo: 15,  label: '3-Day Spark' },
  { days: 7,  coins: 150,  elo: 40,  label: '7-Day Discipline' },
  { days: 14, coins: 350,  elo: 85,  label: '14-Day Fortnight' },
  { days: 21, coins: 600,  elo: 140, label: '21-Day Habit Lock' },
  { days: 30, coins: 1000, elo: 220, label: '30-Day Unbreakable' }
];

// All 28 Indian States + 8 Union Territories with Districts
export const INDIA_STATE_DISTRICTS = {
  'Tripura': ['Dhalai', 'Gomati', 'Khowai', 'North Tripura', 'Sepahijala', 'South Tripura', 'Unakoti', 'West Tripura'],
  'Andhra Pradesh': ['Alluri Sitharama Raju', 'Anakapalli', 'Ananthapuramu', 'Annamayya', 'Bapatla', 'Chittoor', 'Dr. B.R. Ambedkar Konaseema', 'East Godavari', 'Eluru', 'Guntur', 'Kakinada', 'Krishna', 'Kurnool', 'Nandyal', 'NTR', 'Palnadu', 'Parvathipuram Manyam', 'Prakasam', 'Sri Potti Sriramulu Nellore', 'Sri Sathya Sai', 'Srikakulam', 'Tirupati', 'Visakhapatnam', 'Vizianagaram', 'West Godavari', 'YSR Kadapa'],
  'Arunachal Pradesh': ['Anjaw', 'Changlang', 'Dibang Valley', 'East Kameng', 'East Siang', 'Itanagar Capital Complex', 'Kamle', 'Kra Daadi', 'Kurung Kumey', 'Lepa Rada', 'Lohit', 'Longding', 'Lower Dibang Valley', 'Lower Siang', 'Lower Subansiri', 'Namsai', 'Pakke Kessang', 'Papum Pare', 'Shi Yomi', 'Siang', 'Tawang', 'Tirap', 'Upper Siang', 'Upper Subansiri', 'West Kameng', 'West Siang'],
  'Assam': ['Bajali', 'Baksa', 'Barpeta', 'Biswanath', 'Bongaigaon', 'Cachar', 'Charaideo', 'Chirang', 'Darrang', 'Dhemaji', 'Dhubri', 'Dibrugarh', 'Dima Hasao', 'Goalpara', 'Golaghat', 'Hailakandi', 'Hojai', 'Jorhat', 'Kamrup', 'Kamrup Metropolitan', 'Karbi Anglong', 'Karimganj', 'Kokrajhar', 'Lakhimpur', 'Majuli', 'Morigaon', 'Nagaon', 'Nalbari', 'Sivasagar', 'Sonitpur', 'South Salmara-Mankachar', 'Tamulpur', 'Tinsukia', 'Udalguri', 'West Karbi Anglong'],
  'Bihar': ['Araria', 'Arwal', 'Aurangabad', 'Banka', 'Begusarai', 'Bhagalpur', 'Bhojpur', 'Buxar', 'Darbhanga', 'East Champaran', 'Gaya', 'Gopalganj', 'Jamui', 'Jehanabad', 'Kaimur', 'Katihar', 'Khagaria', 'Kishanganj', 'Lakhisarai', 'Madhepura', 'Madhubani', 'Munger', 'Muzaffarpur', 'Nalanda', 'Nawada', 'Patna', 'Purnia', 'Rohtas', 'Saharsa', 'Samastipur', 'Saran', 'Sheikhpura', 'Sheohar', 'Sitamarhi', 'Siwan', 'Supaul', 'Vaishali', 'West Champaran'],
  'Chhattisgarh': ['Balod', 'Baloda Bazar', 'Balrampur', 'Bastar', 'Bemetara', 'Bijapur', 'Bilaspur', 'Dantewada', 'Dhamtari', 'Durg', 'Gariaband', 'Gaurela-Pendra-Marwahi', 'Janjgir-Champa', 'Jashpur', 'Kabirdham', 'Kanker', 'Khairagarh', 'Kondagaon', 'Korba', 'Koriya', 'Mahasamund', 'Manendragarh', 'Mohla-Manpur', 'Mungeli', 'Narayanpur', 'Raigarh', 'Raipur', 'Rajnandgaon', 'Sakti', 'Sarangarh-Bilaigarh', 'Sukma', 'Surajpur', 'Surguja'],
  'Goa': ['North Goa', 'South Goa'],
  'Gujarat': ['Ahmedabad', 'Amreli', 'Anand', 'Aravalli', 'Banaskantha', 'Bharuch', 'Bhavnagar', 'Botad', 'Chhota Udaipur', 'Dahod', 'Dang', 'Devbhoomi Dwarka', 'Gandhinagar', 'Gir Somnath', 'Jamnagar', 'Junagadh', 'Kheda', 'Kutch', 'Mahisagar', 'Mehsana', 'Morbi', 'Narmada', 'Navsari', 'Panchmahal', 'Patan', 'Porbandar', 'Rajkot', 'Sabarkantha', 'Surat', 'Surendranagar', 'Tapi', 'Vadodara', 'Valsad'],
  'Haryana': ['Ambala', 'Bhiwani', 'Charkhi Dadri', 'Faridabad', 'Fatehabad', 'Gurugram', 'Hisar', 'Jhajjar', 'Jind', 'Kaithal', 'Karnal', 'Kurukshetra', 'Mahendragarh', 'Nuh', 'Palwal', 'Panchkula', 'Panipat', 'Rewari', 'Rohtak', 'Sirsa', 'Sonipat', 'Yamunanagar'],
  'Himachal Pradesh': ['Bilaspur', 'Chamba', 'Hamirpur', 'Kangra', 'Kinnaur', 'Kullu', 'Lahaul and Spiti', 'Mandi', 'Shimla', 'Sirmaur', 'Solan', 'Una'],
  'Jharkhand': ['Bokaro', 'Chatra', 'Deoghar', 'Dhanbad', 'Dumka', 'East Singhbhum', 'Garhwa', 'Giridih', 'Godda', 'Gumla', 'Hazaribagh', 'Jamtara', 'Khunti', 'Koderma', 'Latehar', 'Lohardaga', 'Pakur', 'Palamu', 'Ramgarh', 'Ranchi', 'Sahibganj', 'Seraikela Kharsawan', 'Simdega', 'West Singhbhum'],
  'Karnataka': ['Bagalkot', 'Ballari', 'Belagavi', 'Bengaluru Rural', 'Bengaluru Urban', 'Bidar', 'Chamarajanagar', 'Chikkaballapura', 'Chikkamagaluru', 'Chitradurga', 'Dakshina Kannada', 'Davanagere', 'Dharwad', 'Gadag', 'Hassan', 'Haveri', 'Kalaburagi', 'Kodagu', 'Kolar', 'Koppal', 'Mandya', 'Mysuru', 'Raichur', 'Ramanagara', 'Shivamogga', 'Tumakuru', 'Udupi', 'Uttara Kannada', 'Vijayanagara', 'Vijayapura', 'Yadgir'],
  'Kerala': ['Alappuzha', 'Ernakulam', 'Idukki', 'Kannur', 'Kasaragod', 'Kollam', 'Kottayam', 'Kozhikode', 'Malappuram', 'Palakkad', 'Pathanamthitta', 'Thiruvananthapuram', 'Thrissur', 'Wayanad'],
  'Madhya Pradesh': ['Agar Malwa', 'Alirajpur', 'Anuppur', 'Ashoknagar', 'Balaghat', 'Barwani', 'Betul', 'Bhind', 'Bhopal', 'Burhanpur', 'Chhatarpur', 'Chhindwara', 'Damoh', 'Datia', 'Dewas', 'Dhar', 'Dindori', 'Guna', 'Gwalior', 'Harda', 'Indore', 'Jabalpur', 'Jhabua', 'Katni', 'Khandwa', 'Khargone', 'Maihar', 'Mandla', 'Mandsaur', 'Mauganj', 'Morena', 'Narmadapuram', 'Narsinghpur', 'Neemuch', 'Niwari', 'Pandhurna', 'Panna', 'Raisen', 'Rajgarh', 'Ratlam', 'Rewa', 'Sagar', 'Satna', 'Sehore', 'Seoni', 'Shahdol', 'Shajapur', 'Sheopur', 'Shivpuri', 'Sidhi', 'Singrauli', 'Tikamgarh', 'Ujjain', 'Umaria', 'Vidisha'],
  'Maharashtra': ['Ahilyanagar', 'Akola', 'Amravati', 'Beed', 'Bhandara', 'Buldhana', 'Chandrapur', 'Chhatrapati Sambhajinagar', 'Dharashiv', 'Dhule', 'Gadchiroli', 'Gondia', 'Hingoli', 'Jalgaon', 'Jalna', 'Kolhapur', 'Latur', 'Mumbai City', 'Mumbai Suburban', 'Nagpur', 'Nanded', 'Nandurbar', 'Nashik', 'Palghar', 'Parbhani', 'Pune', 'Raigad', 'Ratnagiri', 'Sangli', 'Satara', 'Sindhudurg', 'Solapur', 'Thane', 'Wardha', 'Washim', 'Yavatmal'],
  'Manipur': ['Bishnupur', 'Chandel', 'Churachandpur', 'Imphal East', 'Imphal West', 'Jiribam', 'Kakching', 'Kamjong', 'Kangpokpi', 'Noney', 'Pherzawl', 'Senapati', 'Tamenglong', 'Tengnoupal', 'Thoubal', 'Ukhrul'],
  'Meghalaya': ['East Garo Hills', 'East Jaintia Hills', 'East Khasi Hills', 'Eastern West Khasi Hills', 'North Garo Hills', 'Ri-Bhoi', 'South Garo Hills', 'South West Garo Hills', 'South West Khasi Hills', 'West Garo Hills', 'West Jaintia Hills', 'West Khasi Hills'],
  'Mizoram': ['Aizawl', 'Champhai', 'Hnahthial', 'Khawzawl', 'Kolasib', 'Lawngtlai', 'Lunglei', 'Mamit', 'Saiha', 'Saitual', 'Serchhip'],
  'Nagaland': ['Chumoukedima', 'Dimapur', 'Kiphire', 'Kohima', 'Longleng', 'Mokokchung', 'Mon', 'Niuland', 'Noklak', 'Peren', 'Phek', 'Shamator', 'Tseminyu', 'Tuensang', 'Wokha', 'Zunheboto'],
  'Odisha': ['Angul', 'Balangir', 'Balasore', 'Bargarh', 'Bhadrak', 'Boudh', 'Cuttack', 'Deogarh', 'Dhenkanal', 'Gajapati', 'Ganjam', 'Jagatsinghpur', 'Jajpur', 'Jharsuguda', 'Kalahandi', 'Kandhamal', 'Kendrapara', 'Kendujhar', 'Khordha', 'Koraput', 'Malkangiri', 'Mayurbhanj', 'Nabarangpur', 'Nayagarh', 'Nuapada', 'Puri', 'Rayagada', 'Sambalpur', 'Subarnapur', 'Sundargarh'],
  'Punjab': ['Amritsar', 'Barnala', 'Bathinda', 'Faridkot', 'Fatehgarh Sahib', 'Fazilka', 'Ferozepur', 'Gurdaspur', 'Hoshiarpur', 'Jalandhar', 'Kapurthala', 'Ludhiana', 'Malerkotla', 'Mansa', 'Moga', 'Mohali', 'Muktsar', 'Pathankot', 'Patiala', 'Rupnagar', 'Sangrur', 'Shaheed Bhagat Singh Nagar', 'Tarn Taran'],
  'Rajasthan': ['Ajmer', 'Alwar', 'Banswara', 'Baran', 'Barmer', 'Bharatpur', 'Bhilwara', 'Bikaner', 'Bundi', 'Chittorgarh', 'Churu', 'Dausa', 'Dholpur', 'Dungarpur', 'Hanumangarh', 'Jaipur', 'Jaisalmer', 'Jalore', 'Jhalawar', 'Jhunjhunu', 'Jodhpur', 'Karauli', 'Kota', 'Nagaur', 'Pali', 'Pratapgarh', 'Rajsamand', 'Sawai Madhopur', 'Sikar', 'Sirohi', 'Sri Ganganagar', 'Tonk', 'Udaipur'],
  'Sikkim': ['Gangtok', 'Gyalshing', 'Mangan', 'Namchi', 'Pakyong', 'Soreng'],
  'Tamil Nadu': ['Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri', 'Dindigul', 'Erode', 'Kallakurichi', 'Kanchipuram', 'Kanyakumari', 'Karur', 'Krishnagiri', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Namakkal', 'Nilgiris', 'Perambalur', 'Pudukkottai', 'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga', 'Tenkasi', 'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli', 'Tirupathur', 'Tiruppur', 'Tiruvallur', 'Tiruvannamalai', 'Tiruvarur', 'Vellore', 'Viluppuram', 'Virudhunagar'],
  'Telangana': ['Adilabad', 'Bhadradri Kothagudem', 'Hanumakonda', 'Hyderabad', 'Jagtial', 'Jangaon', 'Jayashankar Bhupalpally', 'Jogulamba Gadwal', 'Kamareddy', 'Karimnagar', 'Khammam', 'Komaram Bheem', 'Mahabubabad', 'Mahabubnagar', 'Mancherial', 'Medak', 'Medchal-Malkajgiri', 'Mulugu', 'Nagarkurnool', 'Nalgonda', 'Narayanpet', 'Nirmal', 'Nizamabad', 'Peddapalli', 'Rajanna Sircilla', 'Rangareddy', 'Sangareddy', 'Siddipet', 'Suryapet', 'Vikarabad', 'Wanaparthy', 'Warangal', 'Yadadri Bhuvanagiri'],
  'Uttar Pradesh': ['Agra', 'Aligarh', 'Ambedkar Nagar', 'Amethi', 'Amroha', 'Auraiya', 'Ayodhya', 'Azamgarh', 'Baghpat', 'Bahraich', 'Ballia', 'Balrampur', 'Banda', 'Barabanki', 'Bareilly', 'Basti', 'Bhadohi', 'Bijnor', 'Budaun', 'Bulandshahr', 'Chandauli', 'Chitrakoot', 'Deoria', 'Etah', 'Etawah', 'Farrukhabad', 'Fatehpur', 'Firozabad', 'Gautam Buddha Nagar (Noida)', 'Ghaziabad', 'Ghazipur', 'Gonda', 'Gorakhpur', 'Hamirpur', 'Hapur', 'Hardoi', 'Hathras', 'Jalaun', 'Jaunpur', 'Jhansi', 'Kannauj', 'Kanpur Dehat', 'Kanpur Nagar', 'Kasganj', 'Kaushambi', 'Kushinagar', 'Lakhimpur Kheri', 'Lalitpur', 'Lucknow', 'Maharajganj', 'Mahoba', 'Mainpuri', 'Mathura', 'Mau', 'Meerut', 'Mirzapur', 'Moradabad', 'Muzaffarnagar', 'Pilibhit', 'Pratapgarh', 'Prayagraj', 'Raebareli', 'Rampur', 'Saharanpur', 'Sambhal', 'Sant Kabir Nagar', 'Shahjahanpur', 'Shamli', 'Shravasti', 'Siddharthnagar', 'Sitapur', 'Sonbhadra', 'Sultanpur', 'Unnao', 'Varanasi'],
  'Uttarakhand': ['Almora', 'Bageshwar', 'Chamoli', 'Champawat', 'Dehradun', 'Haridwar', 'Nainital', 'Pauri Garhwal', 'Pithoragarh', 'Rudraprayag', 'Tehri Garhwal', 'Udham Singh Nagar', 'Uttarkashi'],
  'West Bengal': ['Alipurduar', 'Bankura', 'Birbhum', 'Cooch Behar', 'Dakshin Dinajpur', 'Darjeeling', 'Hooghly', 'Howrah', 'Jalpaiguri', 'Jhargram', 'Kalimpong', 'Kolkata', 'Malda', 'Murshidabad', 'Nadia', 'North 24 Parganas', 'Paschim Bardhaman', 'Paschim Medinipur', 'Purba Bardhaman', 'Purba Medinipur', 'Purulia', 'South 24 Parganas', 'Uttar Dinajpur'],
  // 8 Union Territories
  'Andaman and Nicobar Islands': ['Nicobar', 'North and Middle Andaman', 'South Andaman'],
  'Chandigarh': ['Chandigarh'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Dadra and Nagar Haveli', 'Daman', 'Diu'],
  'Delhi (NCT)': ['Central Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'North East Delhi', 'North West Delhi', 'Shahdara', 'South Delhi', 'South East Delhi', 'South West Delhi', 'West Delhi'],
  'Jammu and Kashmir': ['Anantnag', 'Bandipora', 'Baramulla', 'Budgam', 'Doda', 'Ganderbal', 'Jammu', 'Kathua', 'Kishtwar', 'Kulgam', 'Kupwara', 'Poonch', 'Pulwama', 'Rajouri', 'Ramban', 'Reasi', 'Samba', 'Shopian', 'Srinagar', 'Udhampur'],
  'Ladakh': ['Kargil', 'Leh'],
  'Lakshadweep': ['Lakshadweep'],
  'Puducherry': ['Karaikal', 'Mahe', 'Puducherry', 'Yanam']
};

export const INDIAN_STATES = Object.keys(INDIA_STATE_DISTRICTS);

export function getDistrictsForState(stateName) {
  return INDIA_STATE_DISTRICTS[stateName] || INDIA_STATE_DISTRICTS['Delhi (NCT)'] || ['General'];
}

// EXACT REQUESTED ORDER:
// 1. JEE Main, JEE Advanced -> 2. NEET UG -> 3. CA Foundation, CA Intermediate -> 4. SSC Exams ->
// 5. 10th Board, 12th Board, Other School Exams -> 6. College Exams (unified) -> 7. GATE & More Exams
export const EXAM_CATEGORY_TABS = [
  'All',
  'JEE & NEET',
  'CA & Commerce',
  'SSC & Govt',
  'School & Boards',
  'College',
  'GATE & More'
];

export const EXAM_CATALOG = [
  // 1. JEE & NEET
  { id: 'jee-main', name: 'JEE Main', tag: 'NTA · Engineering', category: 'JEE & NEET', fixedSubjects: true, subjects: ['Physics', 'Chemistry', 'Mathematics'], paceSec: 144, totalMarks: 300, durationMin: 180, schemeId: 'jee_main', defaultPrepEnd: '2027-01-10', defaultEnd: '2027-01-20', defaultQ: 75 },
  { id: 'jee-adv',  name: 'JEE Advanced', tag: 'IIT · Engineering', category: 'JEE & NEET', fixedSubjects: true, subjects: ['Physics', 'Chemistry', 'Mathematics'], paceSec: 180, totalMarks: 360, durationMin: 180, schemeId: 'jee_adv_4', defaultPrepEnd: '2027-05-05', defaultEnd: '2027-05-18', defaultQ: 54 },
  { id: 'neet-ug',  name: 'NEET UG', tag: 'NTA · Medical', category: 'JEE & NEET', fixedSubjects: true, subjects: ['Physics', 'Chemistry', 'Botany', 'Zoology'], paceSec: 60, totalMarks: 720, durationMin: 180, schemeId: 'jee_main', defaultPrepEnd: '2027-04-20', defaultEnd: '2027-05-02', defaultQ: 180 },

  // 2. CA & COMMERCE
  { id: 'ca-found', name: 'CA Foundation', tag: 'ICAI · Entry Level', category: 'CA & Commerce', fixedSubjects: true, subjects: ['Accounting', 'Business Laws', 'Quantitative Aptitude', 'Business Economics'], paceSec: 72, totalMarks: 400, durationMin: 120, schemeId: 'ca_mcq', defaultPrepEnd: '2027-05-01', defaultEnd: '2027-05-14', defaultQ: 100 },
  { id: 'ca-inter', name: 'CA Intermediate', tag: 'ICAI · Group I & II', category: 'CA & Commerce', fixedSubjects: true, subjects: ['Advanced Accounting', 'Corporate & Other Laws', 'Taxation', 'Cost & Management Accounting', 'Auditing & Ethics', 'Financial & Strategic Management'], paceSec: 120, totalMarks: 600, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-22', defaultEnd: '2027-05-05', defaultQ: 100 },

  // 3. SSC & GOVT EXAMS
  { id: 'ssc-cgl',  name: 'SSC CGL', tag: 'Combined Graduate', category: 'SSC & Govt', fixedSubjects: true, subjects: ['General Intelligence & Reasoning', 'General Awareness', 'Quantitative Aptitude', 'English Comprehension'], paceSec: 36, totalMarks: 200, durationMin: 60, schemeId: 'ssc_cgl', defaultPrepEnd: '2027-06-05', defaultEnd: '2027-06-20', defaultQ: 100 },
  { id: 'ssc-chsl', name: 'SSC CHSL', tag: '10+2 Level Govt', category: 'SSC & Govt', fixedSubjects: true, subjects: ['General Intelligence & Reasoning', 'General Awareness', 'Quantitative Aptitude', 'English Comprehension'], paceSec: 36, totalMarks: 200, durationMin: 60, schemeId: 'ssc_cgl', defaultPrepEnd: '2027-06-25', defaultEnd: '2027-07-10', defaultQ: 100 },
  { id: 'ssc-mts',  name: 'SSC MTS', tag: 'Multi-Tasking Staff', category: 'SSC & Govt', fixedSubjects: true, subjects: ['Numerical & Mathematical Ability', 'Reasoning Ability', 'General Awareness', 'English Language'], paceSec: 54, totalMarks: 150, durationMin: 90, schemeId: 'bitsat', defaultPrepEnd: '2027-08-01', defaultEnd: '2027-08-15', defaultQ: 90 },
  { id: 'ssc-gd',   name: 'SSC GD Constable', tag: 'Defense & Police', category: 'SSC & Govt', fixedSubjects: true, subjects: ['General Intelligence & Reasoning', 'General Knowledge & Awareness', 'Elementary Mathematics', 'English / Hindi'], paceSec: 45, totalMarks: 160, durationMin: 60, schemeId: 'ssc_gd', defaultPrepEnd: '2027-02-08', defaultEnd: '2027-02-20', defaultQ: 80 },

  // 4. SCHOOL & BOARDS (10th Board -> 12th Board -> Other School Exams)
  { id: 'board-10',     name: '10th Board', tag: 'CBSE / ICSE / State', category: 'School & Boards', fixedSubjects: false, subjects: ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi / Regional'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-02-15', defaultEnd: '2027-03-01', defaultQ: 38 },
  { id: 'board-12',     name: '12th Board', tag: 'Science / Comm / Arts', category: 'School & Boards', fixedSubjects: false, subjects: ['Physics', 'Chemistry', 'Mathematics', 'English'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-02-15', defaultEnd: '2027-03-01', defaultQ: 35 },
  { id: 'school-other', name: 'Other School Exams', tag: 'Class 9 / 11 / Unit Tests', category: 'School & Boards', fixedSubjects: false, subjects: ['Physics', 'Chemistry', 'Mathematics', 'English'], paceSec: 120, totalMarks: 100, durationMin: 150, schemeId: 'no_neg', defaultPrepEnd: '2027-02-10', defaultEnd: '2027-02-25', defaultQ: 35 },

  // 5. COLLEGE EXAMS (Unified clean option — user picks/adds exact papers)
  { id: 'college-exam', name: 'College Exams', tag: 'B.Tech / B.Sc / B.Com / BA', category: 'College', fixedSubjects: false, subjects: ['Engineering Mathematics', 'Data Structures', 'Core Paper 1', 'Core Paper 2'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 40 },

  // 6. GATE & MORE EXAMS
  { id: 'gate',     name: 'GATE', tag: 'IIT / IISc Postgrad', category: 'GATE & More', fixedSubjects: false, subjects: ['Core Engineering', 'Engineering Mathematics', 'General Aptitude'], paceSec: 165, totalMarks: 100, durationMin: 180, schemeId: 'gate_2m', defaultPrepEnd: '2027-01-25', defaultEnd: '2027-02-06', defaultQ: 65 },
  { id: 'bitsat',   name: 'BITSAT', tag: 'BITS Pilani', category: 'GATE & More', fixedSubjects: true, subjects: ['Physics', 'Chemistry', 'Mathematics', 'English & LR'], paceSec: 83, totalMarks: 390, durationMin: 180, schemeId: 'bitsat', defaultPrepEnd: '2027-05-12', defaultEnd: '2027-05-25', defaultQ: 130 },
  { id: 'cuet-ug',  name: 'CUET UG', tag: 'Central Universities', category: 'GATE & More', fixedSubjects: false, subjects: ['English', 'Domain Subject 1', 'Domain Subject 2', 'General Test'], paceSec: 60, totalMarks: 250, durationMin: 60, schemeId: 'cuet', defaultPrepEnd: '2027-05-02', defaultEnd: '2027-05-15', defaultQ: 50 },
  { id: 'upsc-cse', name: 'UPSC CSE', tag: 'IAS / IPS Civil Services', category: 'GATE & More', fixedSubjects: false, subjects: ['GS Paper 1', 'GS Paper 2', 'GS Paper 3', 'GS Paper 4 (Ethics)', 'CSAT', 'Optional Subject'], paceSec: 72, totalMarks: 200, durationMin: 120, schemeId: 'upsc_prelims', defaultPrepEnd: '2027-05-10', defaultEnd: '2027-05-23', defaultQ: 100 },
  { id: 'upsc-nda', name: 'UPSC NDA / CDS', tag: 'Armed Forces', category: 'GATE & More', fixedSubjects: true, subjects: ['Mathematics', 'General Ability (GAT)', 'English'], paceSec: 75, totalMarks: 900, durationMin: 150, schemeId: 'nda_gat', defaultPrepEnd: '2027-03-30', defaultEnd: '2027-04-11', defaultQ: 150 },
  { id: 'rrb',      name: 'RRB (NTPC / Group D)', tag: 'Indian Railways', category: 'SSC & Govt', fixedSubjects: true, subjects: ['Mathematics', 'General Intelligence & Reasoning', 'General Awareness', 'General Science'], paceSec: 54, totalMarks: 100, durationMin: 90, schemeId: 'upsc_prelims', defaultPrepEnd: '2027-06-01', defaultEnd: '2027-06-15', defaultQ: 100 },
  { id: 'cat',      name: 'CAT (MBA)', tag: 'IIM Management', category: 'GATE & More', fixedSubjects: true, subjects: ['VARC', 'DILR', 'Quantitative Ability'], paceSec: 109, totalMarks: 198, durationMin: 120, schemeId: 'bitsat', defaultPrepEnd: '2027-11-15', defaultEnd: '2027-11-28', defaultQ: 66 },
  { id: 'clat',     name: 'CLAT (Law)', tag: 'NLUs Law Entrance', category: 'GATE & More', fixedSubjects: true, subjects: ['English', 'Current Affairs & GK', 'Legal Reasoning', 'Logical Reasoning', 'Quantitative Techniques'], paceSec: 60, totalMarks: 120, durationMin: 120, schemeId: 'ca_mcq', defaultPrepEnd: '2027-11-22', defaultEnd: '2027-12-05', defaultQ: 120 },
  { id: 'ca-final', name: 'CA Final', tag: 'ICAI · Final', category: 'CA & Commerce', fixedSubjects: true, subjects: ['Financial Reporting', 'Advanced Financial Management', 'Advanced Auditing', 'Direct Tax Laws', 'Indirect Tax Laws', 'Integrated Business Solutions'], paceSec: 120, totalMarks: 600, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-22', defaultEnd: '2027-05-05', defaultQ: 100 },
  { id: 'cfa',      name: 'CFA / FRM / ACCA', tag: 'Global Finance', category: 'CA & Commerce', fixedSubjects: false, subjects: ['Ethics', 'Quantitative Methods', 'Economics', 'Financial Reporting', 'Portfolio Management'], paceSec: 90, totalMarks: 180, durationMin: 240, schemeId: 'no_neg', defaultPrepEnd: '2027-05-05', defaultEnd: '2027-05-18', defaultQ: 90 },
  { id: 'neet-pg',  name: 'NEET PG', tag: 'MD / MS Medical', category: 'JEE & NEET', fixedSubjects: true, subjects: ['Pre-Clinical', 'Para-Clinical', 'Clinical'], paceSec: 63, totalMarks: 800, durationMin: 210, schemeId: 'jee_main', defaultPrepEnd: '2027-06-01', defaultEnd: '2027-06-15', defaultQ: 200 },
  { id: 'other',    name: 'Other (Custom Exam)', tag: 'Build Your Own', category: 'GATE & More', fixedSubjects: false, subjects: ['Subject 1', 'Subject 2'], paceSec: 120, totalMarks: 100, durationMin: 120, schemeId: 'custom', defaultPrepEnd: '2027-03-18', defaultEnd: '2027-03-31', defaultQ: 50 }
];

export const MASTER_SUBJECTS = [
  'Physics', 'Chemistry', 'Mathematics', 'Biology', 'Botany', 'Zoology', 'Science', 'Social Science',
  'English', 'Hindi', 'Bengali', 'Computer Science', 'Information Practices', 'Physical Education',
  'Accountancy', 'Business Studies', 'Economics', 'Accounting', 'Business Laws', 'Taxation', 'Auditing',
  'Quantitative Aptitude', 'General Intelligence & Reasoning', 'General Awareness', 'English Comprehension',
  'Engineering Mathematics', 'Data Structures', 'Algorithms', 'Operating Systems', 'Database Management',
  'Computer Networks', 'Digital Logic', 'Signals & Systems', 'Machine Learning', 'Thermodynamics',
  'GS Paper 1', 'GS Paper 2', 'GS Paper 3', 'GS Paper 4 (Ethics)', 'CSAT', 'VARC', 'DILR', 'Legal Reasoning',
  'History', 'Geography', 'Political Science', 'Psychology', 'Sociology', 'Statistics'
];

export const PIPELINE_STEPS = [
  { idx: 0, short: 'Read PYQs', title: '1. Read PYQs', desc: 'Scan 5–10 recent PYQs to map the exact question patterns before watching.' },
  { idx: 1, short: 'Formulas', title: '2. Formula Sheet & Summary', desc: 'Build your concise formula sheet and read the chapter theme.' },
  { idx: 2, short: 'Lecture', title: '3. Watch Lecture', desc: 'Auto YouTube duration detection, live Watch Pulse, Study Mirror, manual logging, and Undo.' },
  { idx: 3, short: 'Practice', title: '4. Question Practice', desc: 'Timed PYQs with score-based Elo, Level XP, Flow Combo & negative-bleed tracking.' },
  { idx: 4, short: 'Analyse', title: '5. Analyse Q & A', desc: 'Inspect accuracy, solving speed vs exam pace, and mark bleed.' },
  { idx: 5, short: 'Error Log', title: '6. Detailed Error Log Book', desc: 'Log errors with question source, concept, severity, and custom fix notes.' },
  { idx: 6, short: 'Revision', title: '7. Schedule Revision (FSRS)', desc: 'Adaptive FSRS/SM-2 spaced repetition based on accuracy, error frequency, forgetting risk & prep deadline.' }
];

export const SUBJECT_ORDERS = [
  'Chem → Phy → Math', 'Phy → Chem → Math', 'Chem → Math → Phy',
  'Phy → Math → Chem', 'Math → Chem → Phy', 'Math → Phy → Chem',
  'Bio → Chem → Phy', 'Custom Sequence'
];

export const MISTAKE_REASONS = [
  'Concept gap', 'Forgotten formula', 'Calculation error',
  'Misread question', 'Silly mistake', 'Time pressure', 'Guessing', 'Edge case trap'
];

export const MARKING_SCHEMES = {
  'jee_main':     { id: 'jee_main',     label: 'JEE Main / NEET (+4 / -1 / 0)',        correct: 4, incorrect: -1 },
  'jee_adv_4':    { id: 'jee_adv_4',    label: 'JEE Advanced (+4 / -2 / 0)',           correct: 4, incorrect: -2 },
  'bitsat':       { id: 'bitsat',       label: 'BITSAT / CAT / JEE Adv (+3 / -1 / 0)', correct: 3, incorrect: -1 },
  'cuet':         { id: 'cuet',         label: 'CUET UG (+5 / -1 / 0)',                correct: 5, incorrect: -1 },
  'ssc_cgl':      { id: 'ssc_cgl',      label: 'SSC CGL / CHSL (+2 / -0.5 / 0)',       correct: 2, incorrect: -0.5 },
  'ssc_gd':       { id: 'ssc_gd',       label: 'SSC GD (+2 / -0.25 / 0)',              correct: 2, incorrect: -0.25 },
  'upsc_prelims': { id: 'upsc_prelims', label: 'UPSC / RRB (+2 / -0.66 / 0)',          correct: 2, incorrect: -0.66 },
  'nda_gat':      { id: 'nda_gat',      label: 'NDA GAT (+4 / -1.33 / 0)',             correct: 4, incorrect: -1.33 },
  'gate_2m':      { id: 'gate_2m',      label: 'GATE 2-Mark (+2 / -0.66 / 0)',         correct: 2, incorrect: -0.66 },
  'ca_mcq':       { id: 'ca_mcq',       label: 'CA / CLAT MCQ (+1 / -0.25 / 0)',       correct: 1, incorrect: -0.25 },
  'no_neg':       { id: 'no_neg',       label: 'Boards / College / No Negative (+1 / 0)', correct: 1, incorrect: 0 },
  'custom':       { id: 'custom',       label: 'Custom Marking Scheme',                correct: 4, incorrect: -1 }
};

// ===== DAILY, WEEKLY & CO-OP QUESTS =====
export const DAILY_QUEST_TEMPLATES = [
  { id: 'dq-q15',   key: 'pyqs',  title: 'Solve 15 Practice Questions Today',       target: 15, rewardCoins: 45,  rewardXp: 40 },
  { id: 'dq-m30',   key: 'mins',  title: 'Study 30+ Minutes (Lecture / Focus)',     target: 30, rewardCoins: 50,  rewardXp: 45 },
  { id: 'dq-rev1',  key: 'revs',  title: 'Complete 1 FSRS Revision or Fix 1 Error', target: 1,  rewardCoins: 40,  rewardXp: 35 }
];

export const WEEKLY_QUEST_TEMPLATES = [
  { id: 'wq-hrs10', key: 'week_mins', title: 'Log 10 Hours (600m) of Total Study This Week', target: 600, rewardCoins: 220, rewardXp: 200 },
  { id: 'wq-q100',  key: 'week_pyqs', title: 'Solve 100 Practice Questions This Week',       target: 100, rewardCoins: 240, rewardXp: 210 },
  { id: 'wq-mk1',   key: 'week_mocks',title: 'Complete 1 Full Mock Test This Week',          target: 1,   rewardCoins: 180, rewardXp: 160 },
  { id: 'wq-days5', key: 'week_days', title: 'Study on 5 Different Days This Week',          target: 5,   rewardCoins: 260, rewardXp: 220 }
];

// ===== GAME-STYLE PLAYER LEVEL CURVE =====
export function getLevelInfo(playerXp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(playerXp) || 0));
  const level = Math.floor(Math.sqrt(safeXp / 45)) + 1;
  const curMin = Math.pow(level - 1, 2) * 45;
  const nextMin = Math.pow(level, 2) * 45;
  const inLevel = safeXp - curMin;
  const span = Math.max(1, nextMin - curMin);
  const pct = Math.min(100, Math.round((inLevel / span) * 100));
  return { level, playerXp: safeXp, curMin, nextMin, inLevel, needed: Math.max(0, nextMin - safeXp), pct };
}

// ===== FSRS / SM-2 ADAPTIVE SPACED REPETITION =====
export function computeRetrievability(revObj = {}, nowMs = Date.now()) {
  const stability = Math.max(0.5, Number(revObj.stability || 3));
  const lastMs = revObj.lastReviewedAt ? new Date(revObj.lastReviewedAt).getTime() : nowMs;
  const elapsedDays = Math.max(0, (nowMs - lastMs) / 86400000);
  const r = Math.pow(1 + elapsedDays / (9 * stability), -1);
  return Math.max(0, Math.min(100, Math.round(r * 100)));
}

export function computeFsrsSchedule({ rev = {}, rating = 3, accuracy = 70, openErrors = 0, prepDaysLeft = 45 } = {}) {
  let S = Number(rev.stability || 0);
  let D = Number(rev.difficulty || 5.0);
  let reps = Number(rev.reps || 0);
  let lapses = Number(rev.lapses || 0);

  const accFactor = accuracy >= 88 ? -0.7 : accuracy >= 75 ? -0.2 : accuracy >= 60 ? 0.4 : 1.0;
  const errPenalty = Math.min(1.8, openErrors * 0.35);

  if (reps === 0 || S <= 0) {
    const initS = rating === 1 ? 1.0 : rating === 2 ? 2.2 : rating === 3 ? 4.0 : 6.5;
    S = Math.max(1.0, initS * (accuracy >= 85 ? 1.2 : accuracy < 60 ? 0.72 : 1.0) - openErrors * 0.25);
    D = Math.max(1.5, Math.min(9.5, 5.2 + accFactor + errPenalty + (3 - rating) * 0.6));
    reps = rating === 1 ? 0 : 1;
    if (rating === 1) lapses += 1;
  } else {
    const R = computeRetrievability(rev) / 100;
    D = Math.max(1.5, Math.min(9.5, D + (3 - rating) * 0.65 + (openErrors > 2 ? 0.3 : -0.1)));
    if (rating === 1) {
      lapses += 1; reps = 0; S = Math.max(1.0, S * 0.35);
    } else {
      reps += 1;
      const gradeMult = rating === 2 ? 0.85 : rating === 3 ? 1.0 : 1.32;
      const gain = 1 + Math.exp(0.18 * (10 - D)) * Math.pow(S, -0.18) * (Math.exp(0.9 * (1 - R)) - 0.15) * gradeMult;
      S = Math.min(90, Math.max(1.2, S * Math.max(1.15, gain)));
    }
  }

  let rawDays = Math.max(1, Math.round(S));
  if (openErrors >= 3) rawDays = Math.min(rawDays, 3);
  if (prepDaysLeft > 0) {
    const maxAllowed = prepDaysLeft <= 7 ? 2 : prepDaysLeft <= 15 ? 4 : prepDaysLeft <= 30 ? 7 : Math.max(7, Math.floor(prepDaysLeft * 0.45));
    rawDays = Math.min(rawDays, maxAllowed);
  }
  const days = Math.max(1, rawDays);
  const risk = days <= 2 || openErrors >= 3 || accuracy < 60 ? 'High Risk' : days <= 5 ? 'Moderate' : 'Stable';
  return { days, stability: Math.round(S * 100) / 100, difficulty: Math.round(D * 100) / 100, reps, lapses, risk };
}

const SVG_IRON     = `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3L27 8v8c0 6.5-4.6 11-11 13C9.6 27 5 22.5 5 16V8l11-5z" stroke="currentColor" stroke-width="2.1"/><path d="M16 10v12" stroke="currentColor" stroke-width="2"/></svg>`;
const SVG_BRONZE   = `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3L27 8v8c0 6.5-4.6 11-11 13C9.6 27 5 22.5 5 16V8l11-5z" stroke="currentColor" stroke-width="2.1"/><path d="M10 18l6-6 6 6" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
const SVG_SILVER   = `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,3 28,16 16,29 4,16" stroke="currentColor" stroke-width="2.1"/><polygon points="16,10 22,16 16,22 10,16" fill="currentColor" fill-opacity="0.35"/></svg>`;
const SVG_GOLD     = `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,2 28,9 28,23 16,30 4,23 4,9" stroke="currentColor" stroke-width="2.1"/><polygon points="16,8 22,12 22,20 16,24 10,20 10,12" fill="currentColor" fill-opacity="0.32"/></svg>`;
const SVG_PLAT     = `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,2 29,12 24,28 8,28 3,12" stroke="currentColor" stroke-width="2.1"/><polygon points="16,9 23,14 20,22 12,22 9,14" fill="currentColor" fill-opacity="0.38"/></svg>`;
const SVG_DIAMOND  = `<svg viewBox="0 0 32 32" fill="none"><path d="M9 4h14l6 8-13 17L3 12l6-8z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" fill="currentColor" fill-opacity="0.18"/><path d="M3 12h26M16 4v25" stroke="currentColor" stroke-width="1.6"/></svg>`;
const SVG_MASTER   = `<svg viewBox="0 0 32 32" fill="none"><path d="M18 2L6 17h9l-1 13 12-15h-9l1-13z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" fill="currentColor" fill-opacity="0.26"/></svg>`;
const SVG_ELITE_M  = `<svg viewBox="0 0 32 32" fill="none"><path d="M4 23L7 9l6 6 3-9 3 9 6-6 3 14H4z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" fill="currentColor" fill-opacity="0.26"/><line x1="6" y1="27" x2="26" y2="27" stroke="currentColor" stroke-width="2.3"/></svg>`;
const SVG_GM       = `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="12" stroke="currentColor" stroke-width="2.1"/><polygon points="16,6 19,13 26,13 20,18 22,25 16,21 10,25 12,18 6,13 13,13" fill="currentColor"/></svg>`;
const SVG_LEGEND   = `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,2 20,10 30,11 22,18 25,29 16,23 7,29 10,18 2,11 12,10" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.34"/><circle cx="16" cy="16" r="3.5" fill="currentColor"/></svg>`;

export const LEAGUES = [
  { id: 'iron-1',         group: 'Iron',         name: 'Iron 1',         tier: 'Tier I',       minElo: 0,     svg: SVG_IRON },
  { id: 'iron-2',         group: 'Iron',         name: 'Iron 2',         tier: 'Tier II',      minElo: 350,   svg: SVG_IRON },
  { id: 'iron-3',         group: 'Iron',         name: 'Iron 3',         tier: 'Tier III',     minElo: 700,   svg: SVG_IRON },
  { id: 'bronze-1',       group: 'Bronze',       name: 'Bronze 1',       tier: 'Tier I',       minElo: 1100,  svg: SVG_BRONZE },
  { id: 'bronze-2',       group: 'Bronze',       name: 'Bronze 2',       tier: 'Tier II',      minElo: 1550,  svg: SVG_BRONZE },
  { id: 'bronze-3',       group: 'Bronze',       name: 'Bronze 3',       tier: 'Tier III',     minElo: 2000,  svg: SVG_BRONZE },
  { id: 'silver-1',       group: 'Silver',       name: 'Silver 1',       tier: 'Tier I',       minElo: 2500,  svg: SVG_SILVER },
  { id: 'silver-2',       group: 'Silver',       name: 'Silver 2',       tier: 'Tier II',      minElo: 3000,  svg: SVG_SILVER },
  { id: 'silver-3',       group: 'Silver',       name: 'Silver 3',       tier: 'Tier III',     minElo: 3550,  svg: SVG_SILVER },
  { id: 'gold-1',         group: 'Gold',         name: 'Gold 1',         tier: 'Tier I',       minElo: 4100,  svg: SVG_GOLD },
  { id: 'gold-2',         group: 'Gold',         name: 'Gold 2',         tier: 'Tier II',      minElo: 4700,  svg: SVG_GOLD },
  { id: 'gold-3',         group: 'Gold',         name: 'Gold 3',         tier: 'Tier III',     minElo: 5300,  svg: SVG_GOLD },
  { id: 'platinum-1',     group: 'Platinum',     name: 'Platinum 1',     tier: 'Tier I',       minElo: 5900,  svg: SVG_PLAT },
  { id: 'platinum-2',     group: 'Platinum',     name: 'Platinum 2',     tier: 'Tier II',      minElo: 6550,  svg: SVG_PLAT },
  { id: 'platinum-3',     group: 'Platinum',     name: 'Platinum 3',     tier: 'Tier III',     minElo: 7200,  svg: SVG_PLAT },
  { id: 'diamond-1',      group: 'Diamond',      name: 'Diamond 1',      tier: 'Tier I',       minElo: 7850,  svg: SVG_DIAMOND },
  { id: 'diamond-2',      group: 'Diamond',      name: 'Diamond 2',      tier: 'Tier II',      minElo: 8500,  svg: SVG_DIAMOND },
  { id: 'diamond-3',      group: 'Diamond',      name: 'Diamond 3',      tier: 'Tier III',     minElo: 9150,  svg: SVG_DIAMOND },
  { id: 'master-1',       group: 'Master',       name: 'Master 1',       tier: 'Tier I',       minElo: 9800,  svg: SVG_MASTER },
  { id: 'master-2',       group: 'Master',       name: 'Master 2',       tier: 'Tier II',      minElo: 10450, svg: SVG_MASTER },
  { id: 'master-3',       group: 'Master',       name: 'Master 3',       tier: 'Tier III',     minElo: 11100, svg: SVG_MASTER },
  { id: 'elite-master-1', group: 'Elite Master', name: 'Elite Master 1', tier: 'Tier I',       minElo: 11700, svg: SVG_ELITE_M },
  { id: 'elite-master-2', group: 'Elite Master', name: 'Elite Master 2', tier: 'Tier II',      minElo: 12250, svg: SVG_ELITE_M },
  { id: 'elite-master-3', group: 'Elite Master', name: 'Elite Master 3', tier: 'Tier III',     minElo: 12800, svg: SVG_ELITE_M },
  { id: 'grandmaster-1',  group: 'Grandmaster',  name: 'Grandmaster 1',  tier: 'Tier I',       minElo: 13300, svg: SVG_GM },
  { id: 'grandmaster-2',  group: 'Grandmaster',  name: 'Grandmaster 2',  tier: 'Tier II',      minElo: 13750, svg: SVG_GM },
  { id: 'grandmaster-3',  group: 'Grandmaster',  name: 'Grandmaster 3',  tier: 'Tier III',     minElo: 14150, svg: SVG_GM },
  { id: 'legend-1',       group: 'Legend',       name: 'Legend 1',       tier: 'Tier I',       minElo: 14500, svg: SVG_LEGEND },
  { id: 'legend-2',       group: 'Legend',       name: 'Legend 2',       tier: 'Tier II',      minElo: 14750, svg: SVG_LEGEND },
  { id: 'legend-3',       group: 'Legend',       name: 'Legend 3',       tier: '15,000+ Apex', minElo: 15000, svg: SVG_LEGEND }
];

// 108 Functional Store Items across 8 Categories (Cheap -> Medium -> Expensive -> Elite -> Mythic)
export const STORE_CATEGORIES = ['Exam Themes', 'Banners', 'Card Styles', 'Frames', 'Crests', 'Titles', 'Sound Packs', 'Boosters'];

export const STORE_ITEMS = [
  // 1. EXAM-SPECIFIC GOAL THEMES & BACKGROUND WALLPAPERS (12)
  { id: 'et-1',  cat: 'Exam Themes', val: 'et-none',   examTag: 'All',         name: 'Clean Solid Canvas',    price: 0,    tier: 'Free' },
  { id: 'et-2',  cat: 'Exam Themes', val: 'et-jee',    examTag: 'JEE Main',    name: 'IIT Blueprint Grid',    price: 120,  tier: 'Cheap' },
  { id: 'et-3',  cat: 'Exam Themes', val: 'et-neet',   examTag: 'NEET UG',     name: 'AIIMS Pulse Pattern',   price: 120,  tier: 'Cheap' },
  { id: 'et-4',  cat: 'Exam Themes', val: 'et-ca',     examTag: 'CA',          name: 'Chartered Ledger Gold', price: 150,  tier: 'Cheap' },
  { id: 'et-5',  cat: 'Exam Themes', val: 'et-ssc',    examTag: 'SSC',         name: 'Officer Emblem Mesh',   price: 150,  tier: 'Cheap' },
  { id: 'et-6',  cat: 'Exam Themes', val: 'et-board',  examTag: 'Board',       name: 'Board Topper Notebook', price: 90,   tier: 'Cheap' },
  { id: 'et-7',  cat: 'Exam Themes', val: 'et-college',examTag: 'College',     name: 'Campus Circuit Matrix', price: 180,  tier: 'Medium' },
  { id: 'et-8',  cat: 'Exam Themes', val: 'et-gate',   examTag: 'GATE',        name: 'IISc Engineering Mesh', price: 280,  tier: 'Medium' },
  { id: 'et-9',  cat: 'Exam Themes', val: 'et-upsc',   examTag: 'UPSC',        name: 'LBSNAA Pillar Lines',   price: 360,  tier: 'Medium' },
  { id: 'et-10', cat: 'Exam Themes', val: 'et-iitb',   examTag: 'JEE Adv',     name: 'AIR-1 Orbit Blueprint', price: 750,  tier: 'Expensive' },
  { id: 'et-11', cat: 'Exam Themes', val: 'et-aiims',  examTag: 'NEET UG',     name: 'White Coat Constellation', price: 750, tier: 'Expensive' },
  { id: 'et-12', cat: 'Exam Themes', val: 'et-summit', examTag: 'All Goals',   name: 'Sopan Sky Summit Grid', price: 1500, tier: 'Elite' },

  // 2. VISUAL PROFILE BANNERS (16 — Includes Exam Goal Banners!)
  { id: 'bn-1',  cat: 'Banners', val: 'bn-1',  name: 'Glacier Mist',         price: 0,    tier: 'Free' },
  { id: 'bn-2',  cat: 'Banners', val: 'bn-2',  name: 'Arctic Mesh',          price: 60,   tier: 'Cheap' },
  { id: 'bn-3',  cat: 'Banners', val: 'bn-3',  name: 'Blueprint Grid',       price: 120,  tier: 'Cheap' },
  { id: 'bn-4',  cat: 'Banners', val: 'bn-4',  name: 'Aero Stripes',         price: 200,  tier: 'Medium' },
  { id: 'bn-5',  cat: 'Banners', val: 'bn-5',  name: 'Cobalt Columns',       price: 300,  tier: 'Medium' },
  { id: 'bn-6',  cat: 'Banners', val: 'bn-6',  name: 'Sky Radar',            price: 420,  tier: 'Medium' },
  { id: 'bn-7',  cat: 'Banners', val: 'bn-7',  name: 'Ocean Horizon',        price: 600,  tier: 'Medium' },
  { id: 'bn-8',  cat: 'Banners', val: 'bn-8',  name: 'IITian Blueprint',     price: 850,  tier: 'Expensive' },
  { id: 'bn-9',  cat: 'Banners', val: 'bn-9',  name: 'AIIMS Emerald Pulse',  price: 850,  tier: 'Expensive' },
  { id: 'bn-10', cat: 'Banners', val: 'bn-10', name: 'CA Sovereign Navy',    price: 900,  tier: 'Expensive' },
  { id: 'bn-11', cat: 'Banners', val: 'bn-11', name: 'Stratosphere Glow',    price: 1300, tier: 'Expensive' },
  { id: 'bn-12', cat: 'Banners', val: 'bn-12', name: 'Deep Pacific',         price: 1800, tier: 'Elite' },
  { id: 'bn-13', cat: 'Banners', val: 'bn-13', name: 'Polar Aurora',         price: 2600, tier: 'Elite' },
  { id: 'bn-14', cat: 'Banners', val: 'bn-14', name: 'Sovereign Sky',        price: 3600, tier: 'Mythic' },
  { id: 'bn-15', cat: 'Banners', val: 'bn-15', name: 'Midnight Prism',       price: 4500, tier: 'Mythic' },
  { id: 'bn-16', cat: 'Banners', val: 'bn-16', name: 'Legend Crown Aura',    price: 6000, tier: 'Mythic' },

  // 3. PROFILE CARD STYLES (10 — Customizes Profile Modal & Showcase Card Borders/Surface)
  { id: 'cs-1',  cat: 'Card Styles', val: 'cs-1',  name: 'Clean Glass',      price: 0,    tier: 'Free' },
  { id: 'cs-2',  cat: 'Card Styles', val: 'cs-2',  name: 'Sky Accent Trim',  price: 90,   tier: 'Cheap' },
  { id: 'cs-3',  cat: 'Card Styles', val: 'cs-3',  name: 'Frosted Elevation',price: 180,  tier: 'Cheap' },
  { id: 'cs-4',  cat: 'Card Styles', val: 'cs-4',  name: 'Double Blueprint', price: 320,  tier: 'Medium' },
  { id: 'cs-5',  cat: 'Card Styles', val: 'cs-5',  name: 'Cobalt Edge',      price: 480,  tier: 'Medium' },
  { id: 'cs-6',  cat: 'Card Styles', val: 'cs-6',  name: 'Emerald Halo',     price: 700,  tier: 'Medium' },
  { id: 'cs-7',  cat: 'Card Styles', val: 'cs-7',  name: 'Indigo Prism',     price: 1100, tier: 'Expensive' },
  { id: 'cs-8',  cat: 'Card Styles', val: 'cs-8',  name: 'Champion Gold Trim',price: 1800,tier: 'Elite' },
  { id: 'cs-9',  cat: 'Card Styles', val: 'cs-9',  name: 'Obsidian Luxe',    price: 2800, tier: 'Elite' },
  { id: 'cs-10', cat: 'Card Styles', val: 'cs-10', name: 'Apex Crystal',     price: 4200, tier: 'Mythic' },

  // 4. PHOTO FRAMES (14)
  { id: 'fr-1',  cat: 'Frames', val: 'fr-1',  name: 'Standard Ring',    price: 0,    tier: 'Free' },
  { id: 'fr-2',  cat: 'Frames', val: 'fr-2',  name: 'Dashed Tactical',  price: 80,   tier: 'Cheap' },
  { id: 'fr-3',  cat: 'Frames', val: 'fr-3',  name: 'Double Sky',       price: 160,  tier: 'Cheap' },
  { id: 'fr-4',  cat: 'Frames', val: 'fr-4',  name: 'Titanium Bevel',   price: 280,  tier: 'Medium' },
  { id: 'fr-5',  cat: 'Frames', val: 'fr-5',  name: 'Vanguard Edge',    price: 450,  tier: 'Medium' },
  { id: 'fr-6',  cat: 'Frames', val: 'fr-6',  name: 'Sentinel Split',   price: 680,  tier: 'Medium' },
  { id: 'fr-7',  cat: 'Frames', val: 'fr-7',  name: 'Cobalt Seal',      price: 1050, tier: 'Expensive' },
  { id: 'fr-8',  cat: 'Frames', val: 'fr-8',  name: 'Legend Ring',      price: 1550, tier: 'Expensive' },
  { id: 'fr-9',  cat: 'Frames', val: 'fr-9',  name: 'Ice Halo',         price: 2100, tier: 'Elite' },
  { id: 'fr-10', cat: 'Frames', val: 'fr-10', name: 'Royal Crown Ring', price: 2800, tier: 'Elite' },
  { id: 'fr-11', cat: 'Frames', val: 'fr-11', name: 'Orbital Trim',     price: 3600, tier: 'Mythic' },
  { id: 'fr-12', cat: 'Frames', val: 'fr-12', name: 'Apex Diamond',     price: 4500, tier: 'Mythic' },
  { id: 'fr-13', cat: 'Frames', val: 'fr-13', name: 'Emerald Pulse',    price: 1200, tier: 'Expensive' },
  { id: 'fr-14', cat: 'Frames', val: 'fr-14', name: 'Gold Laurels',     price: 5200, tier: 'Mythic' },

  // 5. PROFILE CRESTS (14)
  { id: 'cr-1',  cat: 'Crests', val: 'cr-1',  code: 'I',    name: 'Standard Chevron', price: 0,    tier: 'Free' },
  { id: 'cr-2',  cat: 'Crests', val: 'cr-2',  code: 'II',   name: 'Vector Crosshair', price: 50,   tier: 'Cheap' },
  { id: 'cr-3',  cat: 'Crests', val: 'cr-3',  code: 'III',  name: 'Orbital Ring',     price: 90,   tier: 'Cheap' },
  { id: 'cr-4',  cat: 'Crests', val: 'cr-4',  code: 'IV',   name: 'Hex Core',         price: 150,  tier: 'Cheap' },
  { id: 'cr-5',  cat: 'Crests', val: 'cr-5',  code: 'V',    name: 'Twin Delta',       price: 240,  tier: 'Medium' },
  { id: 'cr-6',  cat: 'Crests', val: 'cr-6',  code: 'VI',   name: 'Prism Blade',      price: 350,  tier: 'Medium' },
  { id: 'cr-7',  cat: 'Crests', val: 'cr-7',  code: 'VII',  name: 'Vanguard Wings',   price: 500,  tier: 'Medium' },
  { id: 'cr-8',  cat: 'Crests', val: 'cr-8',  code: 'VIII', name: 'Sovereign Crown',  price: 750,  tier: 'Expensive' },
  { id: 'cr-9',  cat: 'Crests', val: 'cr-9',  code: 'IX',   name: 'Eclipse Monolith', price: 1100, tier: 'Expensive' },
  { id: 'cr-10', cat: 'Crests', val: 'cr-10', code: 'X',    name: 'Legend Sigil',     price: 1500, tier: 'Elite' },
  { id: 'cr-11', cat: 'Crests', val: 'cr-11', code: 'XI',   name: 'Azure Star',       price: 2000, tier: 'Elite' },
  { id: 'cr-12', cat: 'Crests', val: 'cr-12', code: 'XII',  name: 'Zenith Arc',       price: 2600, tier: 'Mythic' },
  { id: 'cr-13', cat: 'Crests', val: 'cr-13', code: 'XIII', name: 'Sky Citadel',      price: 3400, tier: 'Mythic' },
  { id: 'cr-14', cat: 'Crests', val: 'cr-14', code: 'XIV',  name: 'Sopan Summit',     price: 4500, tier: 'Mythic' },

  // 6. TITLES (20)
  { id: 'tl-1',  cat: 'Titles', val: 'Initiate',        name: 'Initiate',        price: 0,    tier: 'Free' },
  { id: 'tl-2',  cat: 'Titles', val: 'Night Owl',       name: 'Night Owl',       price: 60,   tier: 'Cheap' },
  { id: 'tl-3',  cat: 'Titles', val: 'Dawn Sprinter',   name: 'Dawn Sprinter',   price: 90,   tier: 'Cheap' },
  { id: 'tl-4',  cat: 'Titles', val: 'PYQ Hunter',      name: 'PYQ Hunter',      price: 140,  tier: 'Cheap' },
  { id: 'tl-5',  cat: 'Titles', val: 'Future IITian',   name: 'Future IITian',   price: 220,  tier: 'Medium' },
  { id: 'tl-6',  cat: 'Titles', val: 'Future Doctor',   name: 'Future Doctor',   price: 220,  tier: 'Medium' },
  { id: 'tl-7',  cat: 'Titles', val: 'Future CA',       name: 'Future CA',       price: 220,  tier: 'Medium' },
  { id: 'tl-8',  cat: 'Titles', val: 'Officer Bound',   name: 'Officer Bound',   price: 220,  tier: 'Medium' },
  { id: 'tl-9',  cat: 'Titles', val: 'Zero Bleed',      name: 'Zero Bleed',      price: 320,  tier: 'Medium' },
  { id: 'tl-10', cat: 'Titles', val: 'Speed Demon',     name: 'Speed Demon',     price: 420,  tier: 'Medium' },
  { id: 'tl-11', cat: 'Titles', val: 'Deep Focus',      name: 'Deep Focus',      price: 540,  tier: 'Medium' },
  { id: 'tl-12', cat: 'Titles', val: 'Accuracy Sniper', name: 'Accuracy Sniper', price: 720,  tier: 'Expensive' },
  { id: 'tl-13', cat: 'Titles', val: 'Relentless',      name: 'Relentless',      price: 950,  tier: 'Expensive' },
  { id: 'tl-14', cat: 'Titles', val: 'Syllabus Slayer', name: 'Syllabus Slayer', price: 1200, tier: 'Expensive' },
  { id: 'tl-15', cat: 'Titles', val: 'Rank Breaker',    name: 'Rank Breaker',    price: 1550, tier: 'Elite' },
  { id: 'tl-16', cat: 'Titles', val: 'AIR Contender',   name: 'AIR Contender',   price: 2000, tier: 'Elite' },
  { id: 'tl-17', cat: 'Titles', val: 'Top 0.1%',        name: 'Top 0.1%',        price: 2600, tier: 'Elite' },
  { id: 'tl-18', cat: 'Titles', val: 'Untouchable',     name: 'Untouchable',     price: 3400, tier: 'Mythic' },
  { id: 'tl-19', cat: 'Titles', val: 'Sky Sovereign',   name: 'Sky Sovereign',   price: 4400, tier: 'Mythic' },
  { id: 'tl-20', cat: 'Titles', val: 'Living Legend',   name: 'Living Legend',   price: 5600, tier: 'Mythic' },

  // 7. SOUND PACKS (8)
  { id: 'sd-1', cat: 'Sound Packs', val: 'Crystal Glass',    name: 'Crystal Glass',    price: 0,    tier: 'Free' },
  { id: 'sd-2', cat: 'Sound Packs', val: 'Classic Chime',    name: 'Classic Chime',    price: 70,   tier: 'Cheap' },
  { id: 'sd-3', cat: 'Sound Packs', val: 'Soft Marimba',     name: 'Soft Marimba',     price: 130,  tier: 'Cheap' },
  { id: 'sd-4', cat: 'Sound Packs', val: 'Tactical Click',   name: 'Tactical Click',   price: 220,  tier: 'Medium' },
  { id: 'sd-5', cat: 'Sound Packs', val: 'Chess Clock',      name: 'Chess Clock',      price: 340,  tier: 'Medium' },
  { id: 'sd-6', cat: 'Sound Packs', val: 'Synth Pulse',      name: 'Synth Pulse',      price: 520,  tier: 'Expensive' },
  { id: 'sd-7', cat: 'Sound Packs', val: 'Apex Chord',       name: 'Apex Chord',       price: 820,  tier: 'Expensive' },
  { id: 'sd-8', cat: 'Sound Packs', val: 'Grandmaster Bell', name: 'Grandmaster Bell', price: 1300, tier: 'Elite' },

  // 8. FUNCTIONAL BOOSTERS (14 — Consumable)
  { id: 'bs-1',  cat: 'Boosters', val: 'bounty-reroll', name: 'Quest Refresh Token',              price: 100,  tier: 'Cheap' },
  { id: 'bs-2',  cat: 'Boosters', val: 'lvlxp-2x',      name: '2x Level XP Surge (Next Session)', price: 180,  tier: 'Cheap' },
  { id: 'bs-3',  cat: 'Boosters', val: 'elo-15x',       name: '1.5x Elo Boost (Next Session)',    price: 240,  tier: 'Medium' },
  { id: 'bs-4',  cat: 'Boosters', val: 'coin-2x',       name: '2x Coin Surge (Next Session)',     price: 300,  tier: 'Medium' },
  { id: 'bs-5',  cat: 'Boosters', val: 'dual-surge',    name: '1.5x Elo + 2x Coin Combo',         price: 480,  tier: 'Medium' },
  { id: 'bs-6',  cat: 'Boosters', val: 'bounty-double', name: 'Double Quest Payout (Today)',      price: 560,  tier: 'Medium' },
  { id: 'bs-7',  cat: 'Boosters', val: 'mock-coin-2x',  name: '2x Mock Coin Bonus (Next Mock)',   price: 620,  tier: 'Medium' },
  { id: 'bs-8',  cat: 'Boosters', val: 'elo-overdrive', name: '2x Elo Overdrive (Next Mock)',     price: 760,  tier: 'Expensive' },
  { id: 'bs-9',  cat: 'Boosters', val: 'triple-boost',  name: 'Triple Boost (Elo + Coins + XP)',  price: 980,  tier: 'Expensive' },
  { id: 'bs-10', cat: 'Boosters', val: 'lvlxp-pack-s',  name: 'Study XP Capsule (+120 Lvl XP)',   price: 420,  tier: 'Medium' },
  { id: 'bs-11', cat: 'Boosters', val: 'lvlxp-pack-m',  name: 'Focus XP Vault (+320 Lvl XP)',     price: 950,  tier: 'Expensive' },
  { id: 'bs-12', cat: 'Boosters', val: 'lvlxp-pack-l',  name: 'Master XP Core (+750 Lvl XP)',     price: 1950, tier: 'Elite' },
  { id: 'bs-13', cat: 'Boosters', val: 'lvlxp-pack-xl', name: 'Legend XP Reactor (+1600 Lvl XP)', price: 3600, tier: 'Mythic' },
  { id: 'bs-14', cat: 'Boosters', val: 'coop-boost',    name: 'Co-op Duo Bonus (+100 Lvl XP)',    price: 350,  tier: 'Medium' }
];

const mk = (id, name, subject, priority) => ({ id, name, subject, priority });

export const SYLLABUS_CHAPTERS = [
  // PRIORITY 1 (20)
  mk('p1-phy-units', 'Units and Measurements', 'Physics', 'Priority 1'),
  mk('p1-phy-current', 'Current Electricity', 'Physics', 'Priority 1'),
  mk('p1-phy-dual', 'Dual Nature of Radiation and Matter', 'Physics', 'Priority 1'),
  mk('p1-phy-atoms', 'Atoms', 'Physics', 'Priority 1'),
  mk('p1-phy-nuclei', 'Nuclei', 'Physics', 'Priority 1'),
  mk('p1-phy-semi', 'Semiconductor Electronics', 'Physics', 'Priority 1'),
  mk('p1-phy-ktg', 'Kinetic Theory (KTG)', 'Physics', 'Priority 1'),
  mk('p1-phy-mathtools', 'Mathematical Tools', 'Physics', 'Priority 1'),
  mk('p1-chem-periodic', 'Periodic Table & Periodicity', 'Chemistry', 'Priority 1'),
  mk('p1-chem-atomic', 'Atomic Structure', 'Chemistry', 'Priority 1'),
  mk('p1-chem-bonding', 'Chemical Bonding', 'Chemistry', 'Priority 1'),
  mk('p1-chem-coord', 'Coordination Compounds', 'Chemistry', 'Priority 1'),
  mk('p1-chem-kinetics', 'Chemical Kinetics', 'Chemistry', 'Priority 1'),
  mk('p1-chem-solutions', 'Solutions', 'Chemistry', 'Priority 1'),
  mk('p1-math-matrices', 'Matrices', 'Mathematics', 'Priority 1'),
  mk('p1-math-det', 'Determinants', 'Mathematics', 'Priority 1'),
  mk('p1-math-vectors', 'Vector Algebra', 'Mathematics', 'Priority 1'),
  mk('p1-math-3d', 'Three Dimensional Geometry', 'Mathematics', 'Priority 1'),
  mk('p1-math-stats', 'Statistics', 'Mathematics', 'Priority 1'),
  mk('p1-math-basic', 'Basic Mathematics', 'Mathematics', 'Priority 1'),

  // PRIORITY 2 (21)
  mk('p2-phy-1d', 'Motion in a Straight Line', 'Physics', 'Priority 2'),
  mk('p2-phy-2d', 'Motion in a Plane', 'Physics', 'Priority 2'),
  mk('p2-phy-nlm', 'Laws of Motion', 'Physics', 'Priority 2'),
  mk('p2-phy-circ', 'Circular Motion', 'Physics', 'Priority 2'),
  mk('p2-phy-wpe', 'Work, Energy and Power', 'Physics', 'Priority 2'),
  mk('p2-phy-thermo', 'Thermodynamics', 'Physics', 'Priority 2'),
  mk('p2-phy-efield', 'Electric Charges and Fields', 'Physics', 'Priority 2'),
  mk('p2-phy-epot', 'Electrostatic Potential', 'Physics', 'Priority 2'),
  mk('p2-phy-cap', 'Capacitance', 'Physics', 'Priority 2'),
  mk('p2-phy-mag', 'Moving Charges and Magnetism', 'Physics', 'Priority 2'),
  mk('p2-phy-ray', 'Ray Optics', 'Physics', 'Priority 2'),
  mk('p2-chem-mole', 'Mole Concept', 'Chemistry', 'Priority 2'),
  mk('p2-chem-redox', 'Redox Reactions', 'Chemistry', 'Priority 2'),
  mk('p2-chem-thermo', 'Chemical Thermodynamics', 'Chemistry', 'Priority 2'),
  mk('p2-chem-electro', 'Electrochemistry', 'Chemistry', 'Priority 2'),
  mk('p2-chem-df', 'd- and f-Block Elements', 'Chemistry', 'Priority 2'),
  mk('p2-math-seq', 'Sequence and Series', 'Mathematics', 'Priority 2'),
  mk('p2-math-lcd', 'Limit, Continuity & Differentiability', 'Mathematics', 'Priority 2'),
  mk('p2-math-mod', 'Method of Differentiation', 'Mathematics', 'Priority 2'),
  mk('p2-math-binom', 'Binomial Theorem', 'Mathematics', 'Priority 2'),
  mk('p2-math-prob', 'Probability', 'Mathematics', 'Priority 2'),

  // PRIORITY 3 (14)
  mk('p3-phy-grav', 'Gravitation', 'Physics', 'Priority 3'),
  mk('p3-phy-emi', 'Electromagnetic Induction (EMI)', 'Physics', 'Priority 3'),
  mk('p3-phy-ac', 'Alternating Current (AC)', 'Physics', 'Priority 3'),
  mk('p3-phy-emw', 'Electromagnetic Waves', 'Physics', 'Priority 3'),
  mk('p3-chem-iupac', 'IUPAC Nomenclature', 'Chemistry', 'Priority 3'),
  mk('p3-chem-goc', 'General Organic Chemistry (GOC)', 'Chemistry', 'Priority 3'),
  mk('p3-chem-iso', 'Isomerism', 'Chemistry', 'Priority 3'),
  mk('p3-chem-hydro', 'Hydrocarbon', 'Chemistry', 'Priority 3'),
  mk('p3-math-lines', 'Straight Lines', 'Mathematics', 'Priority 3'),
  mk('p3-math-parabola', 'Parabola', 'Mathematics', 'Priority 3'),
  mk('p3-math-ellipse', 'Ellipse', 'Mathematics', 'Priority 3'),
  mk('p3-math-hyperbola', 'Hyperbola', 'Mathematics', 'Priority 3'),
  mk('p3-math-func', 'Functions', 'Mathematics', 'Priority 3'),
  mk('p3-math-diffeq', 'Differential Equation', 'Mathematics', 'Priority 3'),

  // OTHERS (31)
  mk('ot-phy-com', 'Centre of Mass & System of Particles', 'Physics', 'Others'),
  mk('ot-phy-rot', 'Rotational Motion', 'Physics', 'Others'),
  mk('ot-phy-solids', 'Mechanical Properties of Solids', 'Physics', 'Others'),
  mk('ot-phy-fluids', 'Mechanical Properties of Fluids', 'Physics', 'Others'),
  mk('ot-phy-thermal', 'Thermal Properties of Matter', 'Physics', 'Others'),
  mk('ot-phy-shm', 'Oscillations (SHM)', 'Physics', 'Others'),
  mk('ot-phy-waves', 'Waves', 'Physics', 'Others'),
  mk('ot-phy-magmat', 'Magnetism and Matter', 'Physics', 'Others'),
  mk('ot-phy-waveopt', 'Wave Optics', 'Physics', 'Others'),
  mk('ot-phy-exp', 'Experimental Skills', 'Physics', 'Others'),
  mk('ot-chem-chemeq', 'Chemical Equilibrium', 'Chemistry', 'Others'),
  mk('ot-chem-ioniceq', 'Ionic Equilibrium', 'Chemistry', 'Others'),
  mk('ot-chem-pblock', 'p-Block Elements', 'Chemistry', 'Others'),
  mk('ot-chem-purif', 'Purification of Organic Compounds', 'Chemistry', 'Others'),
  mk('ot-chem-halo', 'Haloalkanes and Haloarenes', 'Chemistry', 'Others'),
  mk('ot-chem-alc', 'Alcohols, Phenols and Ethers', 'Chemistry', 'Others'),
  mk('ot-chem-ald', 'Aldehydes, Ketones & Carboxylic Acids', 'Chemistry', 'Others'),
  mk('ot-chem-amines', 'Amines', 'Chemistry', 'Others'),
  mk('ot-chem-bio', 'Biomolecules', 'Chemistry', 'Others'),
  mk('ot-chem-salt', 'Salt Analysis & Practical Chemistry', 'Chemistry', 'Others'),
  mk('ot-math-sets', 'Sets & Relations', 'Mathematics', 'Others'),
  mk('ot-math-quad', 'Quadratic Equations', 'Mathematics', 'Others'),
  mk('ot-math-complex', 'Complex Number', 'Mathematics', 'Others'),
  mk('ot-math-pnc', 'Permutations and Combinations', 'Mathematics', 'Others'),
  mk('ot-math-trig', 'Trigonometric Functions', 'Mathematics', 'Others'),
  mk('ot-math-itf', 'Inverse Trigonometric Functions', 'Mathematics', 'Others'),
  mk('ot-math-circles', 'Circles', 'Mathematics', 'Others'),
  mk('ot-math-aod', 'Application of Derivatives', 'Mathematics', 'Others'),
  mk('ot-math-indef', 'Indefinite Integration', 'Mathematics', 'Others'),
  mk('ot-math-def', 'Definite Integration', 'Mathematics', 'Others'),
  mk('ot-math-area', 'Application of Integrals', 'Mathematics', 'Others'),

  // JEE MAIN DELETED (14)
  mk('del-phy-comm', 'Communication Systems', 'Physics', 'JEE Main Deleted'),
  mk('del-chem-states', 'States of Matter', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-solid', 'The Solid State', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-surface', 'Surface Chemistry', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-sblock', 's-Block Elements', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-hydrogen', 'Hydrogen', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-metal', 'Metallurgy', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-poly', 'Polymers', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-everyday', 'Chemistry in Everyday Life', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-env', 'Environmental Chemistry', 'Chemistry', 'JEE Main Deleted'),
  mk('del-math-sot', 'Solution of Triangle', 'Mathematics', 'JEE Main Deleted'),
  mk('del-math-trigeq', 'Trigonometric Equation', 'Mathematics', 'JEE Main Deleted'),
  mk('del-math-mi', 'Mathematical Induction', 'Mathematics', 'JEE Main Deleted'),
  mk('del-math-mr', 'Mathematical Reasoning', 'Mathematics', 'JEE Main Deleted')
];

export function getExamById(id) {
  // Gracefully map old college sem-1..8 or class-11 IDs to new unified exams without breaking profiles
  if (typeof id === 'string' && id.startsWith('sem-')) {
    return EXAM_CATALOG.find((e) => e.id === 'college-exam') || EXAM_CATALOG[0];
  }
  if (id === 'class-11') {
    return EXAM_CATALOG.find((e) => e.id === 'school-other') || EXAM_CATALOG[0];
  }
  return EXAM_CATALOG.find((e) => e.id === id) || EXAM_CATALOG[0];
}

export function buildDefaultExamPattern(examId = 'jee-main', subjects = []) {
  const ex = getExamById(examId);
  const sc = MARKING_SCHEMES[ex.schemeId] || MARKING_SCHEMES.jee_main;
  const subList = (Array.isArray(subjects) && subjects.length) ? subjects : ex.subjects;
  const totalQ = ex.defaultQ || 75;
  const perSubjectQ = {};
  const baseCount = Math.floor(totalQ / Math.max(1, subList.length));
  let rem = totalQ - baseCount * subList.length;
  subList.forEach((s) => {
    perSubjectQ[s] = baseCount + (rem > 0 ? 1 : 0);
    if (rem > 0) rem--;
  });
  return {
    pos: sc.correct,
    neg: sc.incorrect,
    unattempted: 0,
    durationMin: ex.durationMin || 180,
    totalQ,
    subjectOrder: subList.join(' → '),
    perSubjectQ,
    isCustom: false
  };
}

export function getStarterChaptersForExam(examId, subjects = []) {
  if (examId === 'jee-main' || examId === 'jee-adv') return SYLLABUS_CHAPTERS;
  const subList = subjects.length ? subjects : getExamById(examId).subjects;
  const list = [];
  subList.forEach((subj, si) => {
    list.push(mk(`mod-${si}-p1a`, `${subj} — Core Foundation 1`, subj, 'Priority 1'));
    list.push(mk(`mod-${si}-p1b`, `${subj} — High-Yield Core 2`, subj, 'Priority 1'));
    list.push(mk(`mod-${si}-p2`,  `${subj} — Applied Module 3`, subj, 'Priority 2'));
    list.push(mk(`mod-${si}-p3`,  `${subj} — Revision & PYQ Set 4`, subj, 'Priority 3'));
  });
  return list;
}

export function getRotationQueueForChapters(chapters, subjects = []) {
  const tiers = ['Priority 1', 'Priority 2', 'Priority 3', 'Others'];
  const orderedSubjs = subjects.length
    ? subjects
    : [...new Set(chapters.filter((c) => c.priority !== 'JEE Main Deleted').map((c) => c.subject))];
  const queue = [];
  for (const tier of tiers) {
    const buckets = orderedSubjs.map((s) => chapters.filter((c) => c.priority === tier && c.subject === s));
    const maxLen = Math.max(0, ...buckets.map((b) => b.length));
    for (let i = 0; i < maxLen; i++) {
      for (const b of buckets) {
        if (b[i]) queue.push(b[i]);
      }
    }
  }
  return queue;
}

const BOT_FIRST = ['Aarav','Vihaan','Aditya','Rohan','Kabir','Arjun','Siddharth','Pranav','Dev','Ishaan','Ananya','Diya','Kavya','Riya','Sneha','Tanvi','Meera','Priya','Neha','Aisha','Karan','Yash','Harsh','Nikhil','Ritvik','Saurabh','Manav','Aryan','Kunal','Varun','Shreya','Nandini','Aditi','Pooja','Kritika','Sanya','Avni','Tanya','Simran','Manya'];
const BOT_LAST = ['_AIR','_27','_Pro','_X','_Zero','_Rank','_Ace','_Max','_Core','_Zen'];
const BOT_EXAMS = ['JEE Main', 'NEET UG', 'SSC CGL', '12th Board', 'CA Foundation', 'College Exams', 'JEE Advanced', 'GATE'];
const BOT_TITLES = ['Initiate', 'Night Owl', 'PYQ Hunter', 'Zero Bleed', 'Speed Demon', 'Accuracy Sniper', 'Relentless', 'Rank Breaker', 'AIR Contender', 'Sky Sovereign'];
const BOT_COLLEGES = ['Self-Study Aspirant', 'Kota Study Circle', 'Agartala Science Academy', 'Delhi Public Prep', 'Mumbai Junior College', 'Bengaluru Tech Prep', 'Hyderabad Merit Batch', 'Kolkata Study Hub'];
const BOT_BIOS = [
  'Automated AI Pacer — calibrated for daily consistency.',
  'AI Pacer tracking steady PYQ speed and accuracy.',
  'Simulated benchmark pacer for your exam tier.'
];
const BOT_STATES = ['Tripura', 'Rajasthan', 'Maharashtra', 'Delhi (NCT)', 'Uttar Pradesh', 'West Bengal', 'Karnataka', 'Telangana'];

// 100 Clearly Identified AI Pacers / Bots distributed from ~450 to ~15,350 Elo
export function generateAiPacers(userExamName = 'JEE Main') {
  const startMs = new Date(`${CAMPAIGN_START}T00:00:00`).getTime();
  const daysElapsed = Math.max(0.5, (Date.now() - startMs) / 86400000);
  const bots = [];
  for (let i = 0; i < 100; i++) {
    const seed = (i + 1) * 1.61803398875;
    const fname = BOT_FIRST[i % BOT_FIRST.length];
    const suffix = BOT_LAST[(i * 3) % BOT_LAST.length];
    const stName = BOT_STATES[i % BOT_STATES.length];
    const distArr = INDIA_STATE_DISTRICTS[stName] || ['General'];
    const dist = distArr[(i * 5) % distArr.length];
    const exam = i % 5 < 3 ? userExamName : BOT_EXAMS[i % BOT_EXAMS.length];

    const tierFactor = i / 99;
    const baseElo = 420 + Math.round(Math.pow(tierFactor, 1.06) * 13650);
    const dailyEloRate = 16 + (tierFactor * 52) + ((Math.sin(seed * 5) + 1) * 4);
    const wave = Math.sin(daysElapsed * 0.7 + seed) * 22;
    const elo = Math.round(baseElo + (dailyEloRate * daysElapsed) + (Math.log1p(daysElapsed) * 20) + wave);

    const dailyHrs = 2.0 + (tierFactor * 6.5) + (Math.cos(seed * 3) * 0.4);
    const studySec = Math.round((dailyHrs * daysElapsed + (i % 5) * 0.35) * 3600);
    const streak = Math.max(1, Math.round((daysElapsed * (0.35 + tierFactor * 0.55)) % 60));
    const chaptersDone = Math.min(86, Math.max(2, Math.round(2 + tierFactor * 72 + daysElapsed * 0.25)));
    const playerXp = Math.max(90, Math.round(elo * 2.2 + studySec / 90));
    const lvlInfo = getLevelInfo(playerXp);

    const lecSec = Math.round(studySec * 0.38);
    const pracSec = Math.round(studySec * 0.34);
    const mockSec = Math.round(studySec * 0.14);
    const focusSec = Math.max(0, studySec - lecSec - pracSec - mockSec);
    const totalQ = Math.max(20, Math.round(pracSec / 135));
    const accuracy = Math.min(96, Math.max(52, Math.round(56 + tierFactor * 36 + Math.sin(seed * 2) * 4)));
    const mocksCount = Math.max(1, Math.round(mockSec / 10800));
    const bestMock = Math.min(292, Math.max(68, Math.round(75 + tierFactor * 205)));

    bots.push({
      id: `pacer-${i + 1}`,
      name: `AI · ${fname}${suffix}${i >= 40 ? (i % 9) + 1 : ''}`,
      botTag: '[BOT]',
      collegeName: BOT_COLLEGES[i % BOT_COLLEGES.length],
      exam,
      attemptLabel: 'Jan 2027 · Dropper',
      state: stName,
      district: dist,
      elo,
      level: lvlInfo.level,
      playerXp,
      studySec,
      streak,
      chaptersDone,
      title: BOT_TITLES[i % BOT_TITLES.length],
      banner: `bn-${(i % 16) + 1}`,
      frame: `fr-${(i % 14) + 1}`,
      crest: `cr-${(i % 14) + 1}`,
      cardStyle: `cs-${(i % 10) + 1}`,
      bio: BOT_BIOS[i % BOT_BIOS.length],
      avatarPhoto: '',
      statsSummary: {
        lecSec, pracSec, mockSec, focusSec, totalQ, accuracy, mocksCount, bestMock,
        revisionsDone: Math.max(1, Math.round(chaptersDone * 1.4))
      },
      isBot: true
    });
  }
  return bots;
}
