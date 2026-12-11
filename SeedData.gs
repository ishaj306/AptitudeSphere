/**
 * Seed Data & Database Initialization Utility
 * Run `setupGoogleSheets()` to automatically create and populate all 5 required tabs:
 * Questions (100 items), Students (60 items), Settings, Responses, and Test Sessions.
 */

function setupGoogleSheets() {
  var ss = getSpreadsheet_();
  logEvent_("INFO", "SETUP", "Starting automated Google Sheets initialization...");
  
  // 1. Setup Settings Sheet
  var settingsSheet = getSheetByNameOrCreate_("Settings", ["Setting Name", "Value", "Description"]);
  if (settingsSheet.getLastRow() <= 1) {
    settingsSheet.appendRow(["Total Questions", 20, "Number of questions randomly selected per attempt"]);
    settingsSheet.appendRow(["Question Bank", 100, "Total pool size of available questions"]);
    settingsSheet.appendRow(["Test Duration (minutes)", 20, "Total duration allowed for quiz in minutes"]);
    settingsSheet.appendRow(["Max Warnings", 3, "Maximum tab-switch warnings before auto-submission"]);
    settingsSheet.appendRow(["Marks Per Question", 1, "Marks awarded per correct answer"]);
    settingsSheet.appendRow(["Negative Marking", 0, "Deduction per wrong answer"]);
    logEvent_("INFO", "SETUP", "Populated Settings sheet.");
  }
  
  // 2. Setup Students Sheet (60 Students)
  var studentsSheet = getSheetByNameOrCreate_("Students", ["Student ID", "Student Name", "Class", "Active"]);
  if (studentsSheet.getLastRow() <= 1) {
    var studentRows = [];
    var sampleNames = [
      "Aarav Sharma", "Vivaan Patel", "Aditya Verma", "Vihaan Gupta", "Arjun Singh",
      "Sai Kumar", "Reyansh Joshi", "Ayaan Malhotra", "Krishna Rao", "Ishaan Nair",
      "Shaurya Saxena", "Atharv Mehta", "Ananya Deshmukh", "Diya Kulkarni", "Gauri Bhat",
      "Sanya Agarwal", "Pari Mittal", "Aaliyah Roy", "Avani Shah", "Myra Choudhury",
      "Devansh Kapoor", "Kabir Mishra", "Rudra Pandey", "Aarush Bansal", "Dhruv Tiwari",
      "Siddharth Hegde", "Aharva Nambiar", "Pranav Reddy", "Yash Chawla", "Rohan Pillai",
      "Isha Sharma", "Riya Jain", "Kavya Bose", "Tanvi Sengupta", "Anushka Mukherjee",
      "Sneha Dutta", "Meera Menon", "Pooja Trivedi", "Kirti Ahuja", "Aditi Das", "Shreya Sen",
      "Nikhil Chopra", "Varun Soni", "Karan Sood", "Manish Bhardwaj", "Harsh Vardhan",
      "Gautam Grover", "Rajesh Khurana", "Amitabh Kaushik", "Deepak Solanki", "Tushar Anand",
      "Sanjay Paswan", "Vikram Rathore", "Saurabh Bisht", "Alok Dwivedi", "Abhinav Shukla",
      "Mohit Rathi", "Pawan Tomar", "Tarun Godara", "Rahul Meena"
    ];
    
    for (var s = 0; s < 60; s++) {
      var sId = "STU" + (s + 1 < 10 ? "00" : (s + 1 < 100 ? "0" : "")) + (s + 1);
      studentRows.push([sId, sampleNames[s], "TYBSc CS", "TRUE"]);
    }
    studentsSheet.getRange(2, 1, studentRows.length, 4).setValues(studentRows);
    logEvent_("INFO", "SETUP", "Populated 60 sample students in Students sheet.");
  }
  
  // 3. Setup Questions Sheet (100 Questions)
  var qSheet = getSheetByNameOrCreate_("Questions", [
    "ID", "Category", "Difficulty", "Question", "Option A", "Option B", "Option C", "Option D", "Correct Answer", "Active"
  ]);
  
  if (qSheet.getLastRow() <= 1) {
    var qRows = generate100SampleQuestions_();
    qSheet.getRange(2, 1, qRows.length, 10).setValues(qRows);
    logEvent_("INFO", "SETUP", "Populated 100 sample questions in Questions sheet.");
  }
  
  // 4. Setup Test Sessions Sheet
  getSheetByNameOrCreate_("Test Sessions", [
    "Session ID", "Student ID", "Start Time", "Selected Question IDs", "Status", "Warning Count", "Submission Reason", "End Time", "Score", "Percentage"
  ]);
  
  // 5. Setup Responses Sheet
  getSheetByNameOrCreate_("Responses", [
    "Timestamp", "Student ID", "Student Name", "Score", "Total", "Percentage", "Start Time", "End Time", "Warnings", "Status", "Session ID"
  ]);
  
  logEvent_("INFO", "SETUP", "Google Sheets automated initialization complete!");
  return "Database successfully initialized with 100 Questions, 60 Students, Settings, Test Sessions, and Responses sheets.";
}

/**
 * Generates 100 structured technical sample questions across 4 categories:
 * Networking, Cybersecurity, OS, General Computing.
 */
function generate100SampleQuestions_() {
  var categories = ["Networking", "Cybersecurity", "Operating Systems", "General Computing"];
  var difficulties = ["Easy", "Medium", "Hard"];
  var questions = [];
  
  var templates = [
    { cat: "Networking", q: "What does TCP stand for?", a: "Transmission Control Protocol", b: "Transfer Control Protocol", c: "Telecomm Connection Protocol", d: "Transport Communication Process", ans: "Option A" },
    { cat: "Networking", q: "Which port is used by HTTP by default?", a: "21", b: "80", c: "443", d: "8080", ans: "Option B" },
    { cat: "Networking", q: "Which layer of the OSI model handles routing?", a: "Physical Layer", b: "Data Link Layer", c: "Network Layer", d: "Transport Layer", ans: "Option C" },
    { cat: "Networking", q: "What is the primary function of DNS?", a: "Encrypt web traffic", b: "Translate domain names to IP addresses", c: "Assign dynamic IPs", d: "Filter spam emails", ans: "Option B" },
    { cat: "Networking", q: "Which protocol is connectionless?", a: "TCP", b: "UDP", c: "FTP", d: "SSH", ans: "Option B" },
    { cat: "Networking", q: "What is the loopback IPv4 address?", a: "192.168.1.1", b: "10.0.0.1", c: "127.0.0.1", d: "0.0.0.0", ans: "Option C" },
    { cat: "Networking", q: "Which port is used by HTTPS?", a: "80", b: "22", c: "443", d: "25", ans: "Option C" },
    { cat: "Networking", q: "What is MAC address length in bits?", a: "32 bits", b: "48 bits", c: "64 bits", d: "128 bits", ans: "Option B" },
    { cat: "Networking", q: "Which device operates primarily at Layer 2 of OSI?", a: "Router", b: "Switch", c: "Hub", d: "Repeater", ans: "Option B" },
    { cat: "Networking", q: "What does CIDR stand for in networking?", a: "Classless Inter-Domain Routing", b: "Centralized IP Domain Register", c: "Connection Interface Domain Router", d: "Core Internet Data Routing", ans: "Option A" },
    
    { cat: "Cybersecurity", q: "What does SSL stand for?", a: "Secure Socket Layer", b: "System Security Level", c: "System Socket Lock", d: "Secure Server Link", ans: "Option A" },
    { cat: "Cybersecurity", q: "Which attack floods a network to make service unavailable?", a: "Man-in-the-Middle", b: "SQL Injection", c: "DoS / DDoS", d: "Phishing", ans: "Option C" },
    { cat: "Cybersecurity", q: "What type of malware encrypts files and demands payment?", a: "Spyware", b: "Adware", c: "Ransomware", d: "Trojan", ans: "Option C" },
    { cat: "Cybersecurity", q: "Which hashing algorithm generates a 256-bit digest?", a: "MD5", b: "SHA-1", c: "SHA-256", d: "CRC32", ans: "Option C" },
    { cat: "Cybersecurity", q: "What is social engineering in security?", a: "Manipulating people into divulging confidential info", b: "Hacking Wi-Fi routers", c: "Building secure networks", d: "Writing firewall rules", ans: "Option A" },
    { cat: "Cybersecurity", q: "What type of key distribution is used in asymmetric encryption?", a: "Shared secret key", b: "Public key and private key", c: "One-time session token", d: "Symmetric key pair", ans: "Option B" },
    { cat: "Cybersecurity", q: "What is Cross-Site Scripting commonly abbreviated as?", a: "CSS", b: "XSS", c: "XSRF", d: "CSX", ans: "Option B" },
    { cat: "Cybersecurity", q: "Which concept ensures data cannot be modified undetected?", a: "Confidentiality", b: "Integrity", c: "Availability", d: "Authentication", ans: "Option B" },
    { cat: "Cybersecurity", q: "What does 2FA stand for?", a: "Two-Factor Authentication", b: "Dual-File Authorization", c: "Two-Fold Algorithm", d: "Double Firewall Access", ans: "Option A" },
    { cat: "Cybersecurity", q: "Which tool is widely used for network packet analysis?", a: "Nmap", b: "Wireshark", c: "Metasploit", d: "John the Ripper", ans: "Option B" },
    
    { cat: "Operating Systems", q: "What is a deadlock in OS?", a: "A process running indefinitely", b: "Two or more processes waiting for resources held by each other", c: "A system crash due to low RAM", d: "A corrupted bootloader", ans: "Option B" },
    { cat: "Operating Systems", q: "Which scheduling algorithm serves processes in order of arrival?", a: "SJF", b: "Round Robin", c: "FCFS", d: "Priority Scheduling", ans: "Option C" },
    { cat: "Operating Systems", q: "What is virtual memory?", a: "Physical RAM installed on motherboard", b: "Memory management technique using secondary storage as RAM extension", c: "Cache memory inside CPU", d: "ROM firmware", ans: "Option B" },
    { cat: "Operating Systems", q: "What is a PCB in OS context?", a: "Printed Circuit Board", b: "Process Control Block", c: "Program Calculation Buffer", d: "Primary Cache Bus", ans: "Option B" },
    { cat: "Operating Systems", q: "Which command lists directory contents in Linux?", a: "dir", b: "ls", c: "list", d: "cat", ans: "Option B" },
    { cat: "Operating Systems", q: "What is thrashing in OS?", a: "High CPU usage", b: "Excessive page swapping between RAM and disk", c: "Disk fragmentation", d: "Process termination", ans: "Option B" },
    { cat: "Operating Systems", q: "Which system call creates a new child process in Unix?", a: "exec()", b: "fork()", c: "spawn()", d: "clone()", ans: "Option B" },
    { cat: "Operating Systems", q: "What is the main advantage of Round Robin scheduling?", a: "Minimizes average wait time", b: "Guarantees process priority", c: "Prevents starvation via time-slicing", d: "Requires zero context switching", ans: "Option C" },
    { cat: "Operating Systems", q: "What is a semaphore?", a: "Hardware interrupt signal", b: "Synchronization variable used to manage concurrent access", c: "File system driver", d: "Network packet header", ans: "Option B" },
    { cat: "Operating Systems", q: "Which file system is standard in modern Windows OS?", a: "FAT32", b: "ext4", c: "NTFS", d: "APFS", ans: "Option C" },

    { cat: "General Computing", q: "What does CPU stand for?", a: "Central Processing Unit", b: "Computer Power Unit", c: "Central Program Utility", d: "Core Processor Unified", ans: "Option A" },
    { cat: "General Computing", q: "How many bits are in one byte?", a: "4", b: "8", c: "16", d: "32", ans: "Option B" },
    { cat: "General Computing", q: "Which data structure operates on LIFO (Last In First Out)?", a: "Queue", b: "Stack", c: "Array", d: "Linked List", ans: "Option B" },
    { cat: "General Computing", q: "What is the time complexity of Binary Search?", a: "O(1)", b: "O(N)", c: "O(log N)", d: "O(N^2)", ans: "Option C" },
    { cat: "General Computing", q: "Which language is primarily used for web browser client scripts?", a: "Python", b: "C++", c: "JavaScript", d: "Java", ans: "Option C" },
    { cat: "General Computing", q: "What does SQL stand for?", a: "Structured Query Language", b: "System Quick Language", c: "Sequential Query Logic", d: "Standard Question List", ans: "Option A" },
    { cat: "General Computing", q: "Which component stores persistent data when power is off?", a: "RAM", b: "Hard Disk / SSD", c: "Cache", d: "Registers", ans: "Option B" },
    { cat: "General Computing", q: "What is the binary representation of decimal 10?", a: "1000", b: "1010", c: "1100", d: "1110", ans: "Option B" },
    { cat: "General Computing", q: "Which data structure uses FIFO (First In First Out)?", a: "Stack", b: "Queue", c: "Tree", d: "Graph", ans: "Option B" },
    { cat: "General Computing", q: "What does API stand for?", a: "Application Programming Interface", b: "Automated Program Integration", c: "Access Point Interface", d: "Applied Process Integration", ans: "Option A" }
  ];
  
  for (var i = 1; i <= 100; i++) {
    var qId = "Q" + (i < 10 ? "00" : (i < 100 ? "0" : "")) + i;
    var tmpl = templates[(i - 1) % templates.length];
    var cat = tmpl.cat;
    var diff = difficulties[(i - 1) % difficulties.length];
    var qText = tmpl.q + " [Item #" + i + "]";
    
    questions.push([
      qId,
      cat,
      diff,
      qText,
      tmpl.a,
      tmpl.b,
      tmpl.c,
      tmpl.d,
      tmpl.ans,
      "TRUE"
    ]);
  }
  
  return questions;
}
