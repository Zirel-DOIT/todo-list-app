// 计时器类
class TaskTimer {
    constructor(taskId, onUpdate = null) {
        this.taskId = taskId;
        this.seconds = 0;
        this.isRunning = false;
        this.intervalId = null;
        this.onUpdate = onUpdate;
        this.loadFromStorage();
    }
    
    // 格式化时间为 HH:MM:SS
    formatTime(seconds) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        
        return [
            hours.toString().padStart(2, '0'),
            minutes.toString().padStart(2, '0'),
            secs.toString().padStart(2, '0')
        ].join(':');
    }
    
    // 开始计时
    start() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.intervalId = setInterval(() => {
            this.seconds++;
            this.saveToStorage();
            if (this.onUpdate) {
                this.onUpdate(this.taskId, this.formatTime(this.seconds), this.isRunning);
            }
        }, 1000);
    }
    
    // 暂停计时
    pause() {
        if (!this.isRunning) return;
        
        this.isRunning = false;
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.saveToStorage();
        if (this.onUpdate) {
            this.onUpdate(this.taskId, this.formatTime(this.seconds), this.isRunning);
        }
    }
    
    // 重置计时
    reset() {
        this.pause();
        this.seconds = 0;
        this.saveToStorage();
        if (this.onUpdate) {
            this.onUpdate(this.taskId, this.formatTime(this.seconds), this.isRunning);
        }
    }
    
    // 切换开始/暂停
    toggle() {
        if (this.isRunning) {
            this.pause();
        } else {
            this.start();
        }
    }
    
    // 保存到LocalStorage
    saveToStorage() {
        try {
            const timers = JSON.parse(localStorage.getItem('todoTimers') || '{}');
            timers[this.taskId] = {
                seconds: this.seconds,
                isRunning: this.isRunning
            };
            localStorage.setItem('todoTimers', JSON.stringify(timers));
        } catch (error) {
            console.error('保存计时器数据失败:', error);
        }
    }
    
    // 从LocalStorage加载
    loadFromStorage() {
        try {
            const timers = JSON.parse(localStorage.getItem('todoTimers') || '{}');
            const timerData = timers[this.taskId];
            if (timerData) {
                this.seconds = timerData.seconds || 0;
                this.isRunning = timerData.isRunning || false;
                
                // 如果之前是运行状态，重新开始计时
                if (this.isRunning) {
                    setTimeout(() => this.start(), 100);
                }
            }
        } catch (error) {
            console.error('加载计时器数据失败:', error);
        }
    }
    
    // 获取当前显示时间
    getDisplayTime() {
        return this.formatTime(this.seconds);
    }
    
    // 销毁计时器
    destroy() {
        this.pause();
    }
}

// 待办事项应用
class TodoApp {
    constructor() {
        this.tasks = [];
        this.taskInput = document.getElementById('taskInput');
        this.addTaskBtn = document.getElementById('addTaskBtn');
        this.taskList = document.getElementById('taskList');
        this.totalTasks = document.getElementById('totalTasks');
        this.themeToggle = document.getElementById('themeToggle');
        this.themeIcon = this.themeToggle.querySelector('.theme-icon');
        this.searchInput = document.getElementById('searchInput');
        this.searchQuery = '';
        this.timers = new Map(); // 存储所有计时器实例
        this.charts = {
            completionChart: null,
            timeChart: null
        };
        
        this.init();
    }
    
    init() {
        // 绑定事件监听器
        this.addTaskBtn.addEventListener('click', () => this.addTask());
        this.taskInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.addTask();
            }
        });
        this.themeToggle.addEventListener('click', () => this.toggleTheme());
        this.searchInput.addEventListener('input', () => this.handleSearch());
        
        // 加载保存的任务和主题偏好
        this.loadTasks();
        this.loadTheme();
        this.updateStats();
        
        // 初始化图表
        this.initCharts();
    }
    
    handleSearch() {
        this.searchQuery = this.searchInput.value.trim().toLowerCase();
        this.renderTasks();
    }
    
    getFilteredTasks() {
        if (!this.searchQuery) {
            return this.tasks;
        }
        
        return this.tasks.filter(task => 
            task.text.toLowerCase().includes(this.searchQuery)
        );
    }
    
    toggleTheme() {
        const currentTheme = document.body.getAttribute('data-theme');
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        
        // 更新主题
        document.body.setAttribute('data-theme', newTheme);
        
        // 更新图标
        this.themeIcon.textContent = newTheme === 'light' ? '🌙' : '☀️';
        
        // 保存主题偏好
        localStorage.setItem('todoTheme', newTheme);
        
        // 重新初始化图表以适配新主题
        this.reinitCharts();
        
        // 显示主题切换消息
        const themeName = newTheme === 'light' ? '亮色' : '暗色';
        this.showMessage(`已切换到${themeName}主题`, 'info');
    }
    
    loadTheme() {
        const savedTheme = localStorage.getItem('todoTheme') || 'light';
        document.body.setAttribute('data-theme', savedTheme);
        this.themeIcon.textContent = savedTheme === 'light' ? '🌙' : '☀️';
    }
    
    addTask() {
        const taskText = this.taskInput.value.trim();
        
        if (taskText === '') {
            this.showMessage('请输入任务内容！', 'warning');
            return;
        }
        
        if (taskText.length > 100) {
            this.showMessage('任务内容不能超过100个字符！', 'warning');
            return;
        }
        
        // 创建新任务对象
        const task = {
            id: Date.now(),
            text: taskText,
            completed: false,
            createdAt: new Date()
        };
        
        this.tasks.push(task);
        this.saveTasks();
        this.renderTasks();
        this.updateStats();
        this.updateCharts(); // 更新图表
        
        // 清空输入框
        this.taskInput.value = '';
        
        // 显示成功消息
        this.showMessage('任务添加成功！', 'success');
        
        // 重新聚焦到输入框
        this.taskInput.focus();
    }
    
    deleteTask(taskId) {
        const taskIndex = this.tasks.findIndex(task => task.id === taskId);
        
        if (taskIndex !== -1) {
            const deletedTask = this.tasks[taskIndex];
            this.tasks.splice(taskIndex, 1);
            this.saveTasks();
            this.renderTasks();
            this.updateStats();
            this.updateCharts(); // 更新图表
            
            this.showMessage(`已删除任务: ${deletedTask.text}`, 'info');
        }
    }
    
    renderTasks() {
        this.taskList.innerHTML = '';
        
        const filteredTasks = this.getFilteredTasks();
        
        if (filteredTasks.length === 0) {
            if (this.searchQuery) {
                // 搜索时没有匹配任务
                this.taskList.innerHTML = `
                    <li class="empty-state">
                        <p>没有找到包含"${this.escapeHtml(this.searchQuery)}"的任务</p>
                    </li>
                `;
            } else {
                // 没有任务
                this.taskList.innerHTML = `
                    <li class="empty-state">
                        <p>暂无任务，请添加新的待办事项</p>
                    </li>
                `;
            }
            return;
        }
        
        filteredTasks.forEach(task => {
            const taskItem = document.createElement('li');
            taskItem.className = `task-item ${task.completed ? 'completed' : ''}`;
            taskItem.setAttribute('draggable', 'true');
            taskItem.setAttribute('data-task-id', task.id);
            
            // 获取或创建计时器
            const timer = this.getOrCreateTimer(task.id);
            const displayTime = timer.getDisplayTime();
            const isRunning = timer.isRunning;
            
            taskItem.innerHTML = `
                <div class="task-content">
                    <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} 
                           onchange="todoApp.toggleTask(${task.id})">
                    <span class="task-text">${this.escapeHtml(task.text)}</span>
                    <div class="timer-section ${isRunning ? 'timer-running' : ''}">
                        <span class="timer-display">${displayTime}</span>
                        <button class="timer-btn start-pause" onclick="todoApp.toggleTimer(${task.id})">
                            ${isRunning ? '暂停' : '开始'}
                        </button>
                        <button class="timer-btn reset" onclick="todoApp.resetTimer(${task.id})">
                            重置
                        </button>
                    </div>
                </div>
                <button class="delete-btn" onclick="todoApp.deleteTask(${task.id})">
                    删除
                </button>
            `;
            
            // 添加拖拽事件监听器
            this.addDragEvents(taskItem);
            this.taskList.appendChild(taskItem);
        });
    }
    
    // 获取或创建计时器
    getOrCreateTimer(taskId) {
        if (!this.timers.has(taskId)) {
            const timer = new TaskTimer(taskId, this.handleTimerUpdate.bind(this));
            this.timers.set(taskId, timer);
        }
        return this.timers.get(taskId);
    }
    
    // 计时器更新回调
    handleTimerUpdate(taskId, displayTime, isRunning) {
        const taskItem = document.querySelector(`[data-task-id="${taskId}"]`);
        if (taskItem) {
            const timerDisplay = taskItem.querySelector('.timer-display');
            const startPauseBtn = taskItem.querySelector('.start-pause');
            const timerSection = taskItem.querySelector('.timer-section');
            
            if (timerDisplay) timerDisplay.textContent = displayTime;
            if (startPauseBtn) startPauseBtn.textContent = isRunning ? '暂停' : '开始';
            if (timerSection) {
                if (isRunning) {
                    timerSection.classList.add('timer-running');
                } else {
                    timerSection.classList.remove('timer-running');
                }
            }
        }
        
        // 计时器运行时实时更新图表
        if (isRunning) {
            this.updateCharts();
        }
    }
    
    // 切换计时器状态
    toggleTimer(taskId) {
        const timer = this.getOrCreateTimer(taskId);
        timer.toggle();
    }
    
    // 重置计时器
    resetTimer(taskId) {
        const timer = this.getOrCreateTimer(taskId);
        timer.reset();
    }
    
    // 删除任务时清理计时器
    deleteTask(taskId) {
        const taskIndex = this.tasks.findIndex(task => task.id === taskId);
        
        if (taskIndex !== -1) {
            const deletedTask = this.tasks[taskIndex];
            this.tasks.splice(taskIndex, 1);
            
            // 清理计时器
            if (this.timers.has(taskId)) {
                const timer = this.timers.get(taskId);
                timer.destroy();
                this.timers.delete(taskId);
                
                // 从LocalStorage删除计时器数据
                try {
                    const timers = JSON.parse(localStorage.getItem('todoTimers') || '{}');
                    delete timers[taskId];
                    localStorage.setItem('todoTimers', JSON.stringify(timers));
                } catch (error) {
                    console.error('删除计时器数据失败:', error);
                }
            }
            
            this.saveTasks();
            this.renderTasks();
            this.updateStats();
            this.updateCharts(); // 更新图表
            
            this.showMessage(`已删除任务: ${deletedTask.text}`, 'info');
        }
    }
    
    addDragEvents(taskItem) {
        taskItem.addEventListener('dragstart', this.handleDragStart.bind(this));
        taskItem.addEventListener('dragover', this.handleDragOver.bind(this));
        taskItem.addEventListener('dragenter', this.handleDragEnter.bind(this));
        taskItem.addEventListener('dragleave', this.handleDragLeave.bind(this));
        taskItem.addEventListener('drop', this.handleDrop.bind(this));
        taskItem.addEventListener('dragend', this.handleDragEnd.bind(this));
    }
    
    handleDragStart(e) {
        e.dataTransfer.setData('text/plain', e.target.getAttribute('data-task-id'));
        e.target.classList.add('dragging');
        setTimeout(() => {
            e.target.classList.add('drag-ghost');
        }, 0);
    }
    
    handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    }
    
    handleDragEnter(e) {
        e.preventDefault();
        if (e.target.classList.contains('task-item')) {
            e.target.classList.add('drag-over');
        }
    }
    
    handleDragLeave(e) {
        if (e.target.classList.contains('task-item')) {
            e.target.classList.remove('drag-over');
        }
    }
    
    handleDrop(e) {
        e.preventDefault();
        
        // 移除所有拖拽样式
        document.querySelectorAll('.task-item.drag-over').forEach(item => {
            item.classList.remove('drag-over');
        });
        
        const draggedTaskId = parseInt(e.dataTransfer.getData('text/plain'));
        const dropTarget = e.target.closest('.task-item');
        
        if (!dropTarget || dropTarget.getAttribute('data-task-id') === draggedTaskId.toString()) {
            return;
        }
        
        const dropTaskId = parseInt(dropTarget.getAttribute('data-task-id'));
        this.reorderTasks(draggedTaskId, dropTaskId);
    }
    
    handleDragEnd(e) {
        // 移除所有拖拽样式
        document.querySelectorAll('.task-item.dragging').forEach(item => {
            item.classList.remove('dragging');
        });
        document.querySelectorAll('.task-item.drag-ghost').forEach(item => {
            item.classList.remove('drag-ghost');
        });
        document.querySelectorAll('.task-item.drag-over').forEach(item => {
            item.classList.remove('drag-over');
        });
    }
    
    reorderTasks(draggedTaskId, dropTaskId) {
        const draggedIndex = this.tasks.findIndex(task => task.id === draggedTaskId);
        const dropIndex = this.tasks.findIndex(task => task.id === dropTaskId);
        
        if (draggedIndex === -1 || dropIndex === -1) {
            return;
        }
        
        // 重新排序数组
        const [draggedTask] = this.tasks.splice(draggedIndex, 1);
        this.tasks.splice(dropIndex, 0, draggedTask);
        
        // 保存并重新渲染
        this.saveTasks();
        this.renderTasks();
        
        // 显示排序成功消息
        this.showMessage('任务顺序已更新', 'success');
    }
    
    toggleTask(taskId) {
        const task = this.tasks.find(task => task.id === taskId);
        if (task) {
            task.completed = !task.completed;
            this.saveTasks();
            this.renderTasks();
            this.updateStats();
            this.updateCharts(); // 更新图表
            
            const status = task.completed ? '已完成' : '未完成';
            this.showMessage(`任务状态已更新: ${status}`, 'info');
        }
    }
    
    updateStats() {
        this.totalTasks.textContent = this.tasks.length;
    }
    
    saveTasks() {
        localStorage.setItem('todoTasks', JSON.stringify(this.tasks));
    }
    
    loadTasks() {
        const savedTasks = localStorage.getItem('todoTasks');
        if (savedTasks) {
            this.tasks = JSON.parse(savedTasks);
            this.renderTasks();
        }
    }
    
    showMessage(message, type = 'info') {
        // 创建消息元素
        const messageEl = document.createElement('div');
        messageEl.className = `message message-${type}`;
        messageEl.textContent = message;
        
        // 添加样式
        messageEl.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 20px;
            border-radius: 8px;
            color: white;
            font-weight: 500;
            z-index: 1000;
            animation: slideInRight 0.3s ease, fadeOut 0.3s ease 2.7s forwards;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        `;
        
        // 根据类型设置背景色
        const colors = {
            success: '#51cf66',
            warning: '#ff922b',
            info: '#339af0',
            error: '#ff6b6b'
        };
        messageEl.style.backgroundColor = colors[type] || colors.info;
        
        // 添加到页面
        document.body.appendChild(messageEl);
        
        // 3秒后自动移除
        setTimeout(() => {
            if (messageEl.parentNode) {
                messageEl.parentNode.removeChild(messageEl);
            }
        }, 3000);
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    // 初始化图表
    initCharts() {
        try {
            // 检查Chart.js是否加载成功
            if (typeof Chart === 'undefined') {
                console.warn('Chart.js未正确加载，图表功能不可用');
                return;
            }
            
            this.initCompletionChart();
            this.initTimeChart();
        } catch (error) {
            console.error('图表初始化失败:', error);
        }
    }
    
    // 初始化任务完成情况饼图
    initCompletionChart() {
        const ctx = document.getElementById('completionChart');
        if (!ctx) return;
        
        const data = this.getCompletionData();
        
        this.charts.completionChart = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: ['已完成', '未完成'],
                datasets: [{
                    data: [data.completed, data.pending],
                    backgroundColor: [
                        this.getThemeColor('success'),
                        this.getThemeColor('warning')
                    ],
                    borderColor: this.getThemeColor('border'),
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: '任务完成情况',
                        color: this.getThemeColor('text-primary'),
                        font: {
                            size: 14,
                            weight: 'bold'
                        }
                    },
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: this.getThemeColor('text-secondary'),
                            font: {
                                size: 12
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = Math.round((value / total) * 100);
                                return `${label}: ${value} (${percentage}%)`;
                            }
                        }
                    }
                },
                animation: {
                    duration: 1000,
                    easing: 'easeOutQuart'
                }
            }
        });
    }
    
    // 初始化任务时间分布柱状图
    initTimeChart() {
        const ctx = document.getElementById('timeChart');
        if (!ctx) return;
        
        const data = this.getTimeData();
        
        this.charts.timeChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: data.labels,
                datasets: [{
                    label: '累计时间 (小时)',
                    data: data.times,
                    backgroundColor: this.createGradient(ctx, this.getThemeColor('primary')),
                    borderColor: this.getThemeColor('primary'),
                    borderWidth: 1,
                    borderRadius: 4,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: '任务时间分布',
                        color: this.getThemeColor('text-primary'),
                        font: {
                            size: 14,
                            weight: 'bold'
                        }
                    },
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: this.getThemeColor('text-secondary'),
                            callback: function(value) {
                                return value + 'h';
                            }
                        },
                        grid: {
                            color: this.getThemeColor('border')
                        }
                    },
                    x: {
                        ticks: {
                            color: this.getThemeColor('text-secondary'),
                            maxRotation: 45,
                            minRotation: 45
                        },
                        grid: {
                            display: false
                        }
                    }
                },
                animation: {
                    duration: 1000,
                    easing: 'easeOutQuart'
                }
            }
        });
    }
    
    // 获取任务完成数据
    getCompletionData() {
        const completed = this.tasks.filter(task => task.completed).length;
        const pending = this.tasks.length - completed;
        return { completed, pending };
    }
    
    // 获取任务时间数据
    getTimeData() {
        const labels = [];
        const times = [];
        
        this.tasks.forEach(task => {
            // 确保计时器实例存在，如果不存在则创建
            const timer = this.getOrCreateTimer(task.id);
            if (timer && timer.seconds > 0) {
                const hours = Math.round((timer.seconds / 3600) * 100) / 100; // 保留2位小数
                labels.push(task.text.length > 10 ? task.text.substring(0, 10) + '...' : task.text);
                times.push(hours);
            }
        });
        
        // 如果没有计时数据，显示提示
        if (times.length === 0) {
            labels.push('暂无计时数据');
            times.push(0);
        }
        
        return { labels, times };
    }
    
    // 获取主题颜色
    getThemeColor(type) {
        const computedStyle = getComputedStyle(document.documentElement);
        return computedStyle.getPropertyValue(`--${type}-color`).trim() || 
               computedStyle.getPropertyValue(`--${type}`).trim();
    }
    
    // 创建渐变背景
    createGradient(ctx, color) {
        const gradient = ctx.createLinearGradient(0, 0, 0, 400);
        gradient.addColorStop(0, color + '80'); // 半透明
        gradient.addColorStop(1, color + '20'); // 更透明
        return gradient;
    }
    
    // 更新所有图表
    updateCharts() {
        try {
            if (this.charts.completionChart) {
                const completionData = this.getCompletionData();
                this.charts.completionChart.data.datasets[0].data = [
                    completionData.completed,
                    completionData.pending
                ];
                this.charts.completionChart.update('none');
            }
            
            if (this.charts.timeChart) {
                const timeData = this.getTimeData();
                this.charts.timeChart.data.labels = timeData.labels;
                this.charts.timeChart.data.datasets[0].data = timeData.times;
                this.charts.timeChart.update('none');
            }
        } catch (error) {
            console.error('更新图表失败:', error);
        }
    }
    
    // 销毁图表
    destroyCharts() {
        Object.values(this.charts).forEach(chart => {
            if (chart) {
                chart.destroy();
            }
        });
        this.charts = {
            completionChart: null,
            timeChart: null
        };
    }
    
    // 重新初始化图表（用于主题切换）
    reinitCharts() {
        this.destroyCharts();
        setTimeout(() => this.initCharts(), 100);
    }
}

// 添加消息动画样式
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes fadeOut {
        from {
            opacity: 1;
        }
        to {
            opacity: 0;
        }
    }
    
    .empty-state {
        text-align: center;
        padding: 40px 20px;
        color: #6c757d;
        font-style: italic;
    }
    
    .empty-state p {
        margin: 0;
        font-size: 16px;
    }
`;
document.head.appendChild(style);

// 初始化应用
const todoApp = new TodoApp();
