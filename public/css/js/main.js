// public/js/main.js

// Global utility functions
const Utils = {
    // Format currency
    formatCurrency: (amount) => {
        return 'Rs. ' + parseFloat(amount).toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,');
    },

    // Format date
    formatDate: (dateString) => {
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return new Date(dateString).toLocaleDateString(undefined, options);
    },

    // Show loading state
    showLoading: (element) => {
        element.innerHTML = '<div class="loading-spinner"></div>';
        element.disabled = true;
    },

    // Hide loading state
    hideLoading: (element, originalText) => {
        element.innerHTML = originalText;
        element.disabled = false;
    },

    // Validate email
    validateEmail: (email) => {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },

    // Debounce function for search inputs
    debounce: (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
};

// Expense management functions
const ExpenseManager = {
    // Calculate total expenses
    calculateTotal: (expenses) => {
        return expenses.reduce((total, expense) => {
            if (expense.type === 'expense') {
                return total + parseFloat(expense.amount);
            } else {
                return total - parseFloat(expense.amount);
            }
        }, 0);
    },

    // Categorize expenses
    categorizeExpenses: (expenses) => {
        const categories = {};
        expenses.forEach(expense => {
            if (!categories[expense.category]) {
                categories[expense.category] = 0;
            }
            if (expense.type === 'expense') {
                categories[expense.category] += parseFloat(expense.amount);
            }
        });
        return categories;
    }
};

// Notification system
const NotificationSystem = {
    // Show temporary notification
    showNotification: (message, type = 'info') => {
        const notification = document.createElement('div');
        notification.className = `alert alert-${type} alert-dismissible fade show position-fixed`;
        notification.style.cssText = `
            top: 20px;
            right: 20px;
            z-index: 9999;
            min-width: 300px;
        `;
        notification.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        document.body.appendChild(notification);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 5000);
    },

    // Mark notification as read
    markAsRead: async (notificationId) => {
        try {
            const response = await fetch(`/notifications/${notificationId}/mark-read`, {
                method: 'POST'
            });
            const data = await response.json();
            if (data.success) {
                NotificationSystem.showNotification('Notification marked as read', 'success');
            }
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    }
};

// WhatsApp integration
const WhatsAppIntegration = {
    // Send settlement message
    sendSettlementMessage: (phoneNumber, debtorName, amount, description) => {
        const message = `Hi ${debtorName}, I'd like to settle the amount of Rs. ${amount} for "${description}". Please confirm.`;
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodedMessage}`;
        window.open(whatsappUrl, '_blank');
    },

    // Share expense details
    shareExpense: (description, amount, participants) => {
        const message = `Expense: ${description}\nAmount: Rs. ${amount}\nSplit between: ${participants.join(', ')}`;
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/?text=${encodedMessage}`;
        window.open(whatsappUrl, '_blank');
    }
};

// Form validation
const FormValidator = {
    // Validate expense form
    validateExpenseForm: (formData) => {
        const errors = [];

        if (!formData.get('amount') || parseFloat(formData.get('amount')) <= 0) {
            errors.push('Please enter a valid amount');
        }

        if (!formData.get('description')?.trim()) {
            errors.push('Please enter a description');
        }

        if (!formData.get('category')?.trim()) {
            errors.push('Please select a category');
        }

        return errors;
    },

    // Validate budget form
    validateBudgetForm: (formData) => {
        const errors = [];

        if (!formData.get('amount') || parseFloat(formData.get('amount')) <= 0) {
            errors.push('Please enter a valid budget amount');
        }

        if (!formData.get('category')?.trim()) {
            errors.push('Please enter a category');
        }

        return errors;
    }
};

// Chart initialization (if you add charts later)
const ChartManager = {
    initExpenseChart: (canvasId, data) => {
        // This would initialize a chart using Chart.js or similar library
        console.log('Initializing chart with data:', data);
    }
};

// Auto-save functionality
const AutoSave = {
    init: () => {
        const forms = document.querySelectorAll('form[data-autosave]');
        forms.forEach(form => {
            const inputs = form.querySelectorAll('input, select, textarea');
            inputs.forEach(input => {
                input.addEventListener('input', Utils.debounce(() => {
                    AutoSave.saveFormState(form);
                }, 1000));
            });
        });
    },

    saveFormState: (form) => {
        const formData = new FormData(form);
        const formState = {};
        for (let [key, value] of formData.entries()) {
            formState[key] = value;
        }
        localStorage.setItem(`autosave_${form.id}`, JSON.stringify(formState));
    },

    loadFormState: (form) => {
        const savedState = localStorage.getItem(`autosave_${form.id}`);
        if (savedState) {
            const formState = JSON.parse(savedState);
            Object.keys(formState).forEach(key => {
                const input = form.querySelector(`[name="${key}"]`);
                if (input) {
                    input.value = formState[key];
                }
            });
        }
    },

    clearFormState: (form) => {
        localStorage.removeItem(`autosave_${form.id}`);
    }
};

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Initialize auto-save
    AutoSave.init();

    // Add confirmation for delete actions
    document.querySelectorAll('[data-confirm]').forEach(element => {
        element.addEventListener('click', function(e) {
            const message = this.getAttribute('data-confirm') || 'Are you sure?';
            if (!confirm(message)) {
                e.preventDefault();
            }
        });
    });

    // Add keyboard shortcuts
    document.addEventListener('keydown', function(e) {
        // Ctrl+D for dashboard
        if (e.ctrlKey && e.key === 'd') {
            e.preventDefault();
            window.location.href = '/dashboard';
        }
        
        // Ctrl+E for expenses
        if (e.ctrlKey && e.key === 'e') {
            e.preventDefault();
            window.location.href = '/expenses';
        }
    });

    // Add service worker for PWA capabilities (optional)
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => console.log('SW registered'))
            .catch(error => console.log('SW registration failed'));
    }
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        Utils,
        ExpenseManager,
        NotificationSystem,
        WhatsAppIntegration,
        FormValidator,
        ChartManager,
        AutoSave
    };
}