class TimeCalculator {
    constructor() {
        this.initializeElements();
        this.bindEvents();
    }

    initializeElements() {
        this.attendanceData = document.getElementById('attendanceData');
        this.calculateBtn = document.getElementById('calculateBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.resultsSection = document.getElementById('resultsSection');
        this.totalHours = document.getElementById('totalHours');
        this.productiveHours = document.getElementById('productiveHours');
        this.breakTime = document.getElementById('breakTime');
        this.outTimeAfter8_5 = document.getElementById('outTimeAfter8_5');
    }

    bindEvents() {
        this.calculateBtn.addEventListener('click', () => this.calculate());
        this.clearBtn.addEventListener('click', () => this.clear());
    }

    clear() {
        this.attendanceData.value = '';
        this.resultsSection.style.display = 'none';
    }

    parseAttendanceData(data) {
        const lines = data.trim().split('\n');
        const entries = [];

        for (const line of lines) {
            if (!line.trim()) continue;
            
            const parts = line.split('\t');
            if (parts.length >= 3) {
                const date = parts[0];
                const time = parts[1];
                const status = parts[2];
                
                // Parse the date and time
                const dateTimeStr = `${date} ${time}`;
                const dateTime = this.parseDateTime(dateTimeStr);
                
                if (dateTime) {
                    entries.push({
                        dateTime: dateTime,
                        status: status,
                        originalLine: line
                    });
                }
            }
        }

        // Sort by dateTime
        entries.sort((a, b) => a.dateTime - b.dateTime);
        return entries;
    }

    parseDateTime(dateTimeStr) {
        // Handle format like "01-Aug-25 09:08 AM"
        const months = {
            'Jan': 0, 'Feb': 1, 'Mar': 2, 'Apr': 3, 'May': 4, 'Jun': 5,
            'Jul': 6, 'Aug': 7, 'Sep': 8, 'Oct': 9, 'Nov': 10, 'Dec': 11
        };

        const match = dateTimeStr.match(/(\d{2})-(\w{3})-(\d{2})\s+(\d{1,2}):(\d{2})\s+(AM|PM)/);
        if (!match) return null;

        const [, day, month, year, hour, minute, ampm] = match;
        const monthIndex = months[month];
        const fullYear = 2000 + parseInt(year);
        let hour24 = parseInt(hour);
        
        if (ampm === 'PM' && hour24 !== 12) hour24 += 12;
        if (ampm === 'AM' && hour24 === 12) hour24 = 0;

        return new Date(fullYear, monthIndex, parseInt(day), hour24, parseInt(minute));
    }

    calculate() {
        const data = this.attendanceData.value.trim();
        if (!data) {
            alert('Please enter attendance data first.');
            return;
        }

        try {
            const entries = this.parseAttendanceData(data);
            if (entries.length === 0) {
                alert('No valid attendance entries found. Please check the data format.');
                return;
            }

            const results = this.analyzeTimeData(entries);
            this.displayResults(results);
            this.resultsSection.style.display = 'block';
            
            // Scroll to results section and focus
            this.resultsSection.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start' 
            });
            
            // Add focus to the results section
            this.resultsSection.focus();
        } catch (error) {
            console.error('Error calculating:', error);
            alert('Error processing the data. Please check the format.');
        }
    }

    analyzeTimeData(entries) {
        const inOutPairs = [];
        const breaks = [];
        let currentIn = null;
        let lastOut = null;

        // Group In/Out pairs and detect breaks
        for (const entry of entries) {
            if (entry.status === 'In') {
                if (lastOut) {
                    // Break between last Out and this In
                    const breakDuration = entry.dateTime - lastOut.dateTime;
                    breaks.push({
                        start: lastOut.dateTime,
                        end: entry.dateTime,
                        duration: breakDuration
                    });
                }
                currentIn = entry;
            } else if (entry.status === 'Out' && currentIn) {
                inOutPairs.push({
                    in: currentIn,
                    out: entry,
                    duration: entry.dateTime - currentIn.dateTime
                });
                lastOut = entry;
                currentIn = null;
            }
        }

        // Calculate total office time (first In to last Out)
        const firstIn = entries.find(e => e.status === 'In');
        const lastOutEntry = entries.filter(e => e.status === 'Out').pop();
        
        let totalOfficeTime = 0;
        if (firstIn && lastOutEntry) {
            totalOfficeTime = lastOutEntry.dateTime - firstIn.dateTime;
        }

        // Calculate productive time (sum of all In-Out pairs)
        const productiveTime = inOutPairs.reduce((total, pair) => total + pair.duration, 0);

        // Calculate total break time
        const totalBreakTime = breaks.reduce((total, break_) => total + break_.duration, 0);

        return {
            totalOfficeTime,
            productiveTime,
            totalBreakTime,
            inOutPairs,
            breaks,
            entries
        };
    }

    formatTime(milliseconds) {
        const hours = Math.floor(milliseconds / (1000 * 60 * 60));
        const minutes = Math.floor((milliseconds % (1000 * 60 * 60)) / (1000 * 60));
        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    }

    formatDateTime(date) {
        return date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    }

    calculateOutTimeAfter8_5Hours(entries, breaks) {
        const firstIn = entries.find(e => e.status === 'In');
        if (!firstIn) return null;
        
        // Use the same break calculation logic as analyzeTimeData
        const totalBreakTime = breaks.reduce((total, break_) => total + break_.duration, 0);
        
        // Calculate out time: first check-in + 8.5 hours + total break time
        const eightAndHalfHours = 8.5 * 60 * 60 * 1000;
        const outTime = new Date(firstIn.dateTime);
        outTime.setTime(outTime.getTime() + eightAndHalfHours + totalBreakTime);
        
        return outTime;
    }



    displayResults(results) {
        // Display summary cards
        this.totalHours.textContent = this.formatTime(results.totalOfficeTime);
        this.productiveHours.textContent = this.formatTime(results.productiveTime);
        this.breakTime.textContent = this.formatTime(results.totalBreakTime);

        // Calculate and display out time after 8.5 hours
        const outTimeAfter8_5 = this.calculateOutTimeAfter8_5Hours(results.entries, results.breaks);
        if (outTimeAfter8_5) {
            this.outTimeAfter8_5.textContent = this.formatDateTime(outTimeAfter8_5);
        } else {
            this.outTimeAfter8_5.textContent = '--:--';
        }
    }


}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new TimeCalculator();
});

