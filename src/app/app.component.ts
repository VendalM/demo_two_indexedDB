import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { interval, Subscription } from 'rxjs';
import { StorageService } from '../services/storage-service';

interface LogEntry {
  timestamp: Date;
  message: string;
  type: 'info' | 'success' | 'error' | 'warning';
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit, OnDestroy {
  isOptionalDBCreated = false;
  isMainDBCreated = false;
  lastOperationSuccess = true;
  lastOperationMessage = 'Ожидание действий';
  lastUpdate = new Date();
  mainDBSize = 0;
  currentTime = new Date();
  operationLogs: LogEntry[] = [];

  private timeSubscription!: Subscription;

  constructor(private storageService: StorageService) {}

  ngOnInit(): void {
    // Инициализируем основную БД
    this.initializeMainDB();

    // Запускаем обновление времени
    this.timeSubscription = interval(1000).subscribe(() => {
      this.currentTime = new Date();
    });

    // Загружаем состояние чекбокса из localStorage
    this.loadToggleState();

    this.addLog('Система инициализирована', 'info');
  }

  ngOnDestroy(): void {
    if (this.timeSubscription) {
      this.timeSubscription.unsubscribe();
    }
  }

  private async initializeMainDB(): Promise<void> {
    try {
      // Проверяем основную БД
      await this.storageService.testStorage();
      this.isMainDBCreated = true;
      this.addLog('Основная БД создана и готова к работе', 'success');
    } catch (error) {
      this.addLog('Ошибка при создании основной БД', 'error');
      console.error('Main DB initialization error:', error);
    }
  }

  async toggleOptionalDB(event: Event): Promise<void> {
    const checkbox = event.target as HTMLInputElement;
    const shouldCreate = checkbox.checked;

    try {
      if (shouldCreate) {
        await this.storageService.createOptionalStore();
        this.isOptionalDBCreated = true;
        this.lastOperationMessage = 'Дополнительная БД успешно создана';
        this.addLog('Дополнительная БД создана', 'success');
      } else {
        await this.storageService.removeOptionalStore();
        this.isOptionalDBCreated = false;
        this.lastOperationMessage = 'Дополнительная БД удалена';
        this.addLog('Дополнительная БД удалена', 'warning');
      }

      this.lastOperationSuccess = true;
      this.lastUpdate = new Date();

      // Сохраняем состояние в localStorage
      localStorage.setItem('optionalDBEnabled', shouldCreate.toString());

    } catch (error) {
      this.lastOperationSuccess = false;
      this.lastOperationMessage = 'Ошибка при работе с БД';
      this.addLog(`Ошибка: ${error}`, 'error');
      console.error('DB toggle error:', error);

      // Возвращаем чекбокс в предыдущее состояние
      checkbox.checked = !shouldCreate;
    }
  }

  async testDatabases(): Promise<void> {
    try {
      await this.storageService.testStorage();
      this.addLog('Тест подключения выполнен успешно', 'success');
      this.lastOperationMessage = 'Все БД работают корректно';
      this.lastOperationSuccess = true;
    } catch (error) {
      this.addLog('Ошибка при тестировании БД', 'error');
      this.lastOperationMessage = 'Ошибка при тестировании';
      this.lastOperationSuccess = false;
    }
  }

  async addTestData(): Promise<void> {
    try {
      const testData = {
        user: {
          id: Date.now(),
          name: 'Test User',
          email: 'test@example.com',
          created: new Date().toISOString()
        },
        settings: {
          theme: 'dark',
          language: 'ru',
          notifications: true
        },
        testItems: Array.from({ length: 10 }, (_, i) => ({
          id: i + 1,
          value: `Test item ${i + 1}`,
          timestamp: new Date().toISOString()
        }))
      };

      await this.storageService.setMainItem('testData', testData);

      if (this.isOptionalDBCreated) {
        await this.storageService.setOptionalItem('analytics', {
          event: 'test_data_added',
          timestamp: new Date().toISOString(),
          dataSize: JSON.stringify(testData).length
        });
      }

      this.addLog('Тестовые данные добавлены', 'success');
      this.lastOperationMessage = 'Тестовые данные успешно добавлены';
      this.lastOperationSuccess = true;

      // Обновляем размер БД
      this.mainDBSize = JSON.stringify(testData).length / 1024 / 1024;

    } catch (error) {
      this.addLog('Ошибка при добавлении тестовых данных', 'error');
      this.lastOperationMessage = 'Ошибка при добавлении данных';
      this.lastOperationSuccess = false;
    }
  }

  async clearAllData(): Promise<void> {
    if (confirm('Вы уверены, что хотите удалить все данные из обеих БД?')) {
      try {
        // Очищаем обе БД
        await this.storageService.clearMainData();
        if (this.isOptionalDBCreated) {
          await this.storageService.clearOptionalData();
        }

        this.addLog('Все данные очищены', 'warning');
        this.lastOperationMessage = 'Все данные успешно очищены';
        this.lastOperationSuccess = true;
        this.mainDBSize = 0;

      } catch (error) {
        this.addLog('Ошибка при очистке данных', 'error');
        this.lastOperationMessage = 'Ошибка при очистке данных';
        this.lastOperationSuccess = false;
      }
    }
  }

  private loadToggleState(): void {
    const savedState = localStorage.getItem('optionalDBEnabled');
    if (savedState === 'true') {
      // Загружаем состояние, но не создаем БД автоматически
      // Пользователь должен явно включить чекбокс
      this.isOptionalDBCreated = false;
      const checkbox = document.getElementById('db-toggle') as HTMLInputElement;
      if (checkbox) {
        checkbox.checked = false;
      }
    }
  }

  private addLog(message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info'): void {
    this.operationLogs.unshift({
      timestamp: new Date(),
      message,
      type
    });

    // Ограничиваем количество логов
    if (this.operationLogs.length > 50) {
      this.operationLogs.pop();
    }
  }

  clearLogs(): void {
    this.operationLogs = [];
    this.addLog('Журнал операций очищен', 'info');
  }
}
