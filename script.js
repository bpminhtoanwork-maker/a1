Chart.register(ChartDataLabels);
let bookings = JSON.parse(localStorage.getItem('homestayData')) || [];
let slideStartDate = new Date(); // Ngày bắt đầu hiển thị slide
let revChart = null, occChart = null;

// 1. CHUYỂN TAB TÁCH BIỆT
function showTab(tabName) {
    document.querySelectorAll('.tab-pane, .nav-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(`tab-${tabName}`).classList.add('active');
    document.getElementById(`btn-${tabName}`).classList.add('active');
    document.getElementById('current-view-title').innerText = (tabName === 'input' ? 'Nhập Booking' : 'Báo Cáo');
    
    if(tabName === 'input') renderSlideGrid();
    else updateReport();
}

// 2. LOGIC SLIDE LỊCH 6 THÁNG
function initSlideSelectors() {
    const monthSel = document.getElementById('slideMonth');
    monthSel.innerHTML = '';
    for(let i=0; i<6; i++) {
        let d = new Date(); d.setMonth(d.getMonth() + i);
        let val = `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2,'0')}`;
        let text = `Tháng ${d.getMonth()+1}/${d.getFullYear()}`;
        monthSel.innerHTML += `<option value="${val}">${text}</option>`;
    }
}

function jumpToDate() {
    const monthVal = document.getElementById('slideMonth').value;
    const weekVal = parseInt(document.getElementById('slideWeek').value);
    const [y, m] = monthVal.split('-').map(Number);
    let targetDate = new Date(y, m - 1, 1);
    targetDate.setDate(targetDate.getDate() + (weekVal - 1) * 7);
    slideStartDate = targetDate;
    renderSlideGrid();
}

function moveSlide(days) {
    slideStartDate.setDate(slideStartDate.getDate() + days);
    renderSlideGrid();
}

function renderSlideGrid() {
    const header = document.getElementById('gridHeader'), body = document.getElementById('gridBody');
    header.innerHTML = '<th class="grid-room-head">Phòng</th>';
    body.innerHTML = '';
    
    const dates = [];
    for(let i=0; i<7; i++) {
        let d = new Date(slideStartDate); d.setDate(d.getDate() + i);
        let ds = d.toISOString().split('T')[0];
        dates.push(ds);
        header.innerHTML += `<th>${d.getDate()}/${d.getMonth()+1}</th>`;
    }

    for(let r=1; r<=10; r++) {
        let room = 'R' + r;
        let row = `<tr><td class="grid-room-head">${room}</td>`;
        dates.forEach(date => {
            let b = bookings.find(x => x.room === room && date >= x.in && date < x.out);
            row += b ? `<td class="busy">${b.name}</td>` : `<td class="free">Trống</td>`;
        });
        body.innerHTML += row + '</tr>';
    }
}

// 3. XỬ LÝ BOOKING
document.getElementById('bookingForm').onsubmit = function(e) {
    e.preventDefault();
    const room = document.getElementById('roomNumber').value, cin = document.getElementById('checkIn').value, cout = document.getElementById('checkOut').value;
    if(bookings.some(b => b.room === room && cin < b.out && cout > b.in)) return alert("Trùng lịch!");

    const manual = parseFloat(document.getElementById('manualPrice').value), srv = parseFloat(document.getElementById('servicePrice').value) || 0;
    let tRoom = 0, n = 0, d = new Date(cin), end = new Date(cout);
    while(d < end) {
        tRoom += manual > 0 ? manual : (d.getDay() === 6 ? 1500000 : 1200000);
        d.setDate(d.getDate() + 1); n++;
    }
    if(n <= 0) return alert("Ngày lỗi!");

    bookings.push({ name: document.getElementById('guestName').value, source: document.getElementById('guestSource').value, room, in: cin, out: cout, total: tRoom + srv, n, srv });
    localStorage.setItem('homestayData', JSON.stringify(bookings));
    this.reset(); renderSlideGrid(); alert("Đã lưu!");
};

// 4. BÁO CÁO & BIỂU ĐỒ
function updateReport() {
    const month = document.getElementById('reportMonth').value;
    const tbody = document.getElementById('reportTableBody'); tbody.innerHTML = '';
    let rev = 0, nights = 0, srcD = { Page:0, Tiktok:0, Booking:0, Airbnb:0, "Giới thiệu":0 };
    const daysInM = month ? new Date(month.split('-')[0], month.split('-')[1], 0).getDate() : 30;

    bookings.forEach((b, i) => {
        if(!month || b.in.startsWith(month)) {
            rev += b.total; nights += b.n; srcD[b.source] += b.total;
            tbody.innerHTML += `<tr><td><b>${b.room}</b></td><td>${b.name}</td><td>${b.in.slice(5)}➜${b.out.slice(5)}</td><td>${b.total.toLocaleString()}đ</td><td><button onclick="delB(${i})">✕</button></td></tr>`;
        }
    });

    document.getElementById('totalR').innerText = rev.toLocaleString() + 'đ';
    let rate = Math.round((nights / (10 * daysInM)) * 100) || 0;
    document.getElementById('totalO').innerText = rate + "%";
    drawCharts(srcD, rate);
}

function drawCharts(src, rate) {
    const opt = { plugins: { datalabels: { color: '#fff', formatter: (v, c) => {
        let s = c.dataset.data.reduce((x, y) => x + y, 0);
        return s > 0 ? (v * 100 / s).toFixed(0) + "%" : "";
    } } }, maintainAspectRatio: false };
    if(revChart) revChart.destroy();
    revChart = new Chart(document.getElementById('revPie'), { type: 'pie', data: { labels: Object.keys(src), datasets: [{ data: Object.values(src), backgroundColor: ['#4285F4','#EA4335','#FBBC05','#34A853','#8E44AD'] }] }, options: opt });
    if(occChart) occChart.destroy();
    occChart = new Chart(document.getElementById('occPie'), { type: 'doughnut', data: { labels: ['Lấp', 'Trống'], datasets: [{ data: [rate, 100-rate], backgroundColor: ['#34A853','#eee'] }] }, options: opt });
}

// 5. HELPER
function filterToday() { document.getElementById('reportMonth').value = ''; updateReport(); }
function exportExcel() { const ws = XLSX.utils.json_to_sheet(bookings); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Data"); XLSX.writeFile(wb, "Homestay.xlsx"); }
function delB(i) { if(confirm("Xoá?")) { bookings.splice(i,1); localStorage.setItem('homestayData', JSON.stringify(bookings)); updateReport(); } }
function handleAuth() { const p = document.getElementById('auth-phone').value, ps = document.getElementById('auth-pass').value; if(ps === '123') { sessionStorage.setItem('isLoggedIn','true'); showApp(); } }
function showApp() { 
    document.getElementById('auth-overlay').style.display='none'; document.getElementById('main-content').style.display='block';
    document.getElementById('reportMonth').value = new Date().toISOString().slice(0, 7);
    initSlideSelectors(); renderSlideGrid();
}
function logout() { sessionStorage.clear(); location.reload(); }
function resetData() { if(confirm("Xóa sạch?")) { localStorage.clear(); location.reload(); } }
window.onload = () => { if(sessionStorage.getItem('isLoggedIn')) showApp(); };