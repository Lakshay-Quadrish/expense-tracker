document.addEventListener('DOMContentLoaded', async () => {
    // State
    let expenses = [];
    let currentUser = JSON.parse(localStorage.getItem('user')) || null;
    let filter = {
        category: 'All',
        month: getCurrentMonth()
    };
    let isOnline = false;

    // DOM Elements - Auth
    const authSection = document.getElementById('auth-section');
    const mainApp = document.getElementById('main-app');
    const loginCard = document.getElementById('login-card');
    const signupCard = document.getElementById('signup-card');
    const forgotCard = document.getElementById('forgot-card');

    // DOM Elements - App
    const expenseList = document.getElementById('expense-list');
    const addExpenseBtn = document.getElementById('add-expense-btn');
    const modal = document.getElementById('add-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const cancelBtn = document.getElementById('cancel-btn');
    const addExpenseForm = document.getElementById('add-expense-form');
    const filterCategory = document.getElementById('filter-category');
    const filterMonth = document.getElementById('filter-month');
    const displayMonthTotal = document.getElementById('month-total-display');
    const currentDateDisplay = document.getElementById('current-date-display');
    const logoutBtn = document.getElementById('logout-btn');
    const userNameDisplay = document.getElementById('user-name-display');
    const userAvatar = document.getElementById('user-avatar');

    // Initialize
    async function init() {
        if (currentUser) {
            showApp();
        } else {
            showAuth();
        }

        // Check API connection
        isOnline = await API.checkConnection();

        if (!isOnline && currentUser) {
            showWarning('🔌 Offline mode. Data synced with local storage.', 3000);
        }

        // Set default date in form
        const dateInput = document.getElementById('date');
        if (dateInput) {
            dateInput.valueAsDate = new Date();
            dateInput.max = new Date().toISOString().split("T")[0];
        }

        // Set default filter month
        if (filterMonth) filterMonth.value = getCurrentMonth();

        // Display current date header
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        if (currentDateDisplay) currentDateDisplay.textContent = new Date().toLocaleDateString('en-US', options);

        if (currentUser) {
            updateUserUI();
            await loadExpenses();
        }

        setupAuthListeners();
    }

    function showApp() {
        authSection.classList.add('hidden');
        mainApp.classList.remove('hidden');
    }

    function showAuth() {
        authSection.classList.remove('hidden');
        mainApp.classList.add('hidden');
    }

    function updateUserUI() {
        if (currentUser) {
            userNameDisplay.textContent = currentUser.name;
            userAvatar.textContent = currentUser.name.charAt(0).toUpperCase();
            if (currentUser.avatar) {
                userAvatar.innerHTML = `<img src="${currentUser.avatar}" style="width:100%; height:100%; border-radius:50%">`;
            }
        }
    }

    function setupAuthListeners() {
        // Screen toggling
        document.getElementById('to-signup').onclick = (e) => {
            e.preventDefault();
            loginCard.classList.add('hidden');
            signupCard.classList.remove('hidden');
        };
        document.getElementById('to-login').onclick = (e) => {
            e.preventDefault();
            signupCard.classList.add('hidden');
            loginCard.classList.remove('hidden');
        };
        document.getElementById('to-forgot').onclick = (e) => {
            e.preventDefault();
            loginCard.classList.add('hidden');
            forgotCard.classList.remove('hidden');
        };
        document.getElementById('back-to-login').onclick = (e) => {
            e.preventDefault();
            forgotCard.classList.add('hidden');
            loginCard.classList.remove('hidden');
        };

        // Forms
        document.getElementById('login-form').onsubmit = async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            try {
                showLoading(true);
                const res = await API.login(email, password);
                if (res.success) {
                    currentUser = res.data.user;
                    showApp();
                    updateUserUI();
                    await loadExpenses();
                    showSuccess(`Welcome back, ${currentUser.name}!`);
                } else {
                    showError(res.message);
                }
            } catch (err) {
                showError('Login failed. Please check your connection.');
            } finally {
                showLoading(false);
            }
        };

        document.getElementById('signup-form').onsubmit = async (e) => {
            e.preventDefault();
            const name = document.getElementById('signup-name').value;
            const email = document.getElementById('signup-email').value;
            const password = document.getElementById('signup-password').value;
            try {
                showLoading(true);
                const res = await API.signup({ name, email, password });
                if (res.success) {
                    currentUser = res.data.user;
                    showApp();
                    updateUserUI();
                    await loadExpenses();
                    showSuccess(`Account created! Welcome, ${currentUser.name}`);
                } else {
                    showError(res.message);
                }
            } catch (err) {
                showError('Signup failed. Email may already be in use.');
            } finally {
                showLoading(false);
            }
        };

        document.getElementById('forgot-form').onsubmit = (e) => {
            e.preventDefault();
            showSuccess('Reset link sent to your email!');
            forgotCard.classList.add('hidden');
            loginCard.classList.remove('hidden');
        };

        document.getElementById('google-login-btn').onclick = async () => {
            // Simulated Google Auth for demo purposes
            showNotification('Connecting to Google...', 'info', 2000);
            setTimeout(async () => {
                try {
                    const res = await API.googleAuth({
                        name: 'Google User',
                        email: 'google@example.com',
                        googleId: 'g' + Date.now(),
                        avatar: 'https://i.pravatar.cc/150?u=google'
                    });
                    if (res.success) {
                        currentUser = res.data.user;
                        showApp();
                        updateUserUI();
                        await loadExpenses();
                        showSuccess('Signed in with Google!');
                    }
                } catch (err) {
                    showError('Google authentication failed.');
                }
            }, 1000);
        };
    }

    logoutBtn.onclick = () => {
        if (confirm('Are you sure you want to logout?')) {
            API.logout();
        }
    };

    // --- Core Functions ---

    async function loadExpenses() {
        try {
            showLoading(true);
            expenses = await API.getExpenses(filter);
            render();
        } catch (error) {
            console.error('Failed to load expenses:', error);
            showError('Failed to load expenses. Please try again.');
        } finally {
            showLoading(false);
        }
    }

    async function addExpense(e) {
        e.preventDefault();

        const amount = parseFloat(document.getElementById('amount').value);
        const category = document.getElementById('category').value;
        const date = document.getElementById('date').value;
        const notes = document.getElementById('notes').value;

        if (isNaN(amount) || amount <= 0) {
            showError("Please enter a valid amount greater than 0");
            return;
        }

        try {
            showLoading(true);
            const newExpense = await API.createExpense({ amount, category, date, notes });
            expenses.unshift(newExpense);
            render();
            closeModal();
            addExpenseForm.reset();
            document.getElementById('date').valueAsDate = new Date();
            showSuccess('Expense added successfully!');
        } catch (error) {
            showError('Failed to add expense: ' + error.message);
        } finally {
            showLoading(false);
        }
    }

    async function deleteExpense(id) {
        if (confirm("Are you sure you want to delete this expense?")) {
            try {
                showLoading(true);
                await API.deleteExpense(id);
                expenses = expenses.filter(expense => expense._id !== id);
                render();
                showSuccess('Expense deleted!');
            } catch (error) {
                showError('Failed to delete: ' + error.message);
            } finally {
                showLoading(false);
            }
        }
    }

    // --- Helper Functions ---

    function getCurrentMonth() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        return `${year}-${month}`;
    }

    function formatCurrency(amount) {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR'
        }).format(amount);
    }

    function showLoading(show) {
        document.body.style.cursor = show ? 'wait' : 'default';
        const btns = document.querySelectorAll('button');
        btns.forEach(btn => btn.disabled = show);
    }

    function showNotification(message, type = 'error', duration = 5000) {
        const existing = document.querySelectorAll('.custom-notification');
        existing.forEach(n => n.remove());

        const notification = document.createElement('div');
        notification.className = `custom-notification ${type}`;

        const icons = {
            error: 'fa-circle-exclamation',
            success: 'fa-circle-check',
            warning: 'fa-triangle-exclamation',
            info: 'fa-circle-info'
        };

        notification.innerHTML = `
            <i class="fa-solid ${icons[type] || icons.info}"></i>
            <span>${message}</span>
            <button class="notification-close">
                <i class="fa-solid fa-xmark"></i>
            </button>
        `;

        document.body.appendChild(notification);
        notification.querySelector('.notification-close').onclick = () => notification.remove();

        setTimeout(() => notification.classList.add('show'), 10);
        if (duration > 0) {
            setTimeout(() => {
                notification.classList.remove('show');
                setTimeout(() => notification.remove(), 300);
            }, duration);
        }
    }

    function showError(message) { showNotification(message, 'error', 5000); }
    function showSuccess(message) { showNotification(message, 'success', 3000); }
    function showWarning(message, duration = 5000) { showNotification(message, 'warning', duration); }

    // --- Rendering ---

    function render() {
        renderDashboard();
        renderExpenseList();
    }

    function renderDashboard() {
        const currentMonth = filter.month;
        const currentMonthExpenses = expenses.filter(expense => {
            const expenseDate = new Date(expense.date);
            const expenseMonth = `${expenseDate.getFullYear()}-${String(expenseDate.getMonth() + 1).padStart(2, '0')}`;
            return expenseMonth === currentMonth;
        });

        const total = currentMonthExpenses.reduce((sum, expense) => sum + expense.amount, 0);
        displayMonthTotal.textContent = formatCurrency(total);

        const categories = ["Food", "Travel", "Shopping", "Bills", "Others"];
        const categoryTotals = categories.map(cat => {
            const catTotal = currentMonthExpenses
                .filter(expense => expense.category === cat)
                .reduce((sum, expense) => sum + expense.amount, 0);

            const el = document.getElementById(`total-${cat.toLowerCase()}`);
            if (el) el.textContent = formatCurrency(catTotal);
            return catTotal;
        });

        updateChart(categories, categoryTotals);
    }

    let expenseChart = null;
    function updateChart(labels, data) {
        const ctx = document.getElementById('expenseChart').getContext('2d');
        if (expenseChart) expenseChart.destroy();

        const totalData = data.reduce((a, b) => a + b, 0);
        const chartData = totalData > 0 ? data : [1];
        const chartColors = totalData > 0 ? ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF'] : ['rgba(255, 255, 255, 0.1)'];
        const chartLabels = totalData > 0 ? labels : ['No Expenses'];

        expenseChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: chartLabels,
                datasets: [{
                    data: chartData,
                    backgroundColor: chartColors,
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: 'white', font: { family: 'Inter', size: 12 } }
                    },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                let label = context.label || '';
                                if (label) label += ': ';
                                if (context.parsed !== null && totalData > 0) {
                                    label += formatCurrency(context.parsed);
                                }
                                return label;
                            }
                        }
                    }
                },
                cutout: '75%'
            }
        });
    }

    function renderExpenseList() {
        expenseList.innerHTML = "";
        if (expenses.length === 0) {
            expenseList.innerHTML = '<li class="empty-state">No transactions yet.</li>';
            return;
        }

        expenses.forEach(expense => {
            const li = document.createElement('li');
            li.className = 'expense-item';
            const iconMap = { "Food": "fa-utensils", "Travel": "fa-plane", "Shopping": "fa-bag-shopping", "Bills": "fa-indian-rupee-sign", "Others": "fa-tags" };
            const iconClass = iconMap[expense.category] || "fa-circle";
            const displayDate = new Date(expense.date).toLocaleDateString('en-IN');

            li.innerHTML = `
                <div class="expense-info">
                    <div class="icon-box" style="width: 40px; height: 40px; border-radius: 50%; background: rgba(255,255,255,0.05); display: flex; justify-content: center; align-items: center;">
                        <i class="fa-solid ${iconClass}"></i>
                    </div>
                    <div class="expense-details">
                        <h4>${expense.category}</h4>
                        <p>${displayDate} ${expense.notes ? `• ${expense.notes}` : ''}</p>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 15px;">
                    <span class="expense-amount">${formatCurrency(expense.amount)}</span>
                    <button class="delete-btn" data-id="${expense._id}"><i class="fa-solid fa-trash"></i></button>
                </div>
            `;
            expenseList.appendChild(li);
        });
    }

    // --- App Event Listeners ---
    addExpenseBtn.onclick = () => modal.classList.remove('hidden');
    function closeModal() { modal.classList.add('hidden'); }
    closeModalBtn.onclick = closeModal;
    cancelBtn.onclick = closeModal;
    window.onclick = (e) => { if (e.target === modal) closeModal(); };
    addExpenseForm.onsubmit = addExpense;
    filterCategory.onchange = (e) => { filter.category = e.target.value; render(); };
    filterMonth.onchange = (e) => { filter.month = e.target.value; loadExpenses(); };
    expenseList.onclick = (e) => {
        const btn = e.target.closest('.delete-btn');
        if (btn) deleteExpense(btn.dataset.id);
    };

    // Run
    await init();

    // Splash Screen
    const splash = document.getElementById('splash-screen');
    if (splash) {
        setTimeout(() => {
            splash.classList.add('fade-out');
            setTimeout(() => splash.remove(), 500);
        }, 1500);
    }
});
