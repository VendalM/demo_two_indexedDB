// storage.service.ts
import { Injectable } from '@angular/core';
import localForage from 'localforage';

interface VerificationData {
  verified: boolean;
  timestamp: number;
}

interface TestData {
  message: string;
  timestamp: number;
}

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  private mainStore!: LocalForage;
  private optionalStore: LocalForage | null = null;

  private readonly MAIN_DB_NAME = 'MainStorage';
  private readonly OPTIONAL_DB_NAME = 'OptionalStorage';

  constructor() {
    this.initMainStore();
  }

  // ========== ИНИЦИАЛИЗАЦИЯ ==========

  /**
   * Инициализация основной БД
   */
  private async initMainStore(): Promise<void> {
    try {
      this.mainStore = localForage.createInstance({
        name: this.MAIN_DB_NAME,
        storeName: 'main_data',
        driver: [
          localForage.INDEXEDDB,
          localForage.WEBSQL,
          localForage.LOCALSTORAGE
        ],
        version: 1.0,
        size: 5 * 1024 * 1024, // 5MB
        description: 'Основное хранилище приложения'
      });

      await this.mainStore.ready();
      console.log(`✅ Основная БД "${this.MAIN_DB_NAME}" создана`);
    } catch (error) {
      console.error(`❌ Ошибка создания основной БД "${this.MAIN_DB_NAME}":`, error);
      throw error;
    }
  }

  /**
   * Создание опциональной БД
   */
  async createOptionalStore(): Promise<void> {
    try {
      // Проверяем и удаляем старую БД если существует
      await this.deleteDatabaseIfExists(this.OPTIONAL_DB_NAME);

      this.optionalStore = localForage.createInstance({
        name: this.OPTIONAL_DB_NAME,
        storeName: 'optional_data',
        driver: [
          localForage.INDEXEDDB,
          localForage.WEBSQL,
          localForage.LOCALSTORAGE
        ],
        version: 1.0,
        size: 5 * 1024 * 1024, // 5MB
        description: 'Дополнительное хранилище приложения'
      });

      await this.optionalStore.ready();
      console.log(`✅ Опциональная БД "${this.OPTIONAL_DB_NAME}" создана`);

      // Проверяем работоспособность
      await this.verifyOptionalStore();

    } catch (error) {
      console.error(`❌ Ошибка создания опциональной БД:`, error);
      throw error;
    }
  }

  /**
   * Полное удаление опциональной БД
   */
  async removeOptionalStore(): Promise<void> {
    if (!this.optionalStore) {
      console.log('⚠️ Опциональная БД уже удалена или не создана');
      return;
    }

    try {
      console.log(`🗑️ Начинаю полное удаление БД "${this.OPTIONAL_DB_NAME}"...`);

      // 1. Закрываем соединение
      this.optionalStore = null;

      // 2. Полностью удаляем базу данных
      await this.deleteDatabase(this.OPTIONAL_DB_NAME);

      console.log(`✅ БД "${this.OPTIONAL_DB_NAME}" полностью удалена из системы`);

    } catch (error) {
      console.error(`❌ Ошибка удаления БД:`, error);
      this.optionalStore = null;
      throw error;
    }
  }

  /**
   * Принудительное удаление всех копий БД
   */
  async forceRemoveOptionalStore(): Promise<void> {
    console.log('🔄 Принудительное удаление опциональной БД...');

    try {
      this.optionalStore = null;

      // Удаляем основную БД
      await this.deleteDatabase(this.OPTIONAL_DB_NAME);

      // Удаляем возможные остатки
      await this.cleanupDatabaseRemnants(this.OPTIONAL_DB_NAME);

      console.log(`✅ Все копии БД "${this.OPTIONAL_DB_NAME}" удалены`);

    } catch (error) {
      console.error('❌ Ошибка принудительного удаления:', error);
      throw error;
    }
  }

  // ========== ПРОВЕРКИ И ВАЛИДАЦИЯ ==========

  /**
   * Проверка работоспособности опциональной БД
   */
  private async verifyOptionalStore(): Promise<void> {
    if (!this.optionalStore) return;

    try {
      const testKey = 'db_verification_' + Date.now();
      const testData: VerificationData = { verified: true, timestamp: Date.now() };

      await this.optionalStore.setItem(testKey, testData);
      const retrieved = await this.optionalStore.getItem<VerificationData>(testKey);

      if (retrieved && retrieved.verified) {
        console.log('✅ Опциональная БД проверена и работает');
        await this.optionalStore.removeItem(testKey);
      } else {
        throw new Error('Данные не совпадают');
      }
    } catch (error) {
      console.error('❌ Ошибка проверки опциональной БД:', error);
      throw error;
    }
  }

  /**
   * Тестирование работы всех БД
   */
  async testStorage(): Promise<{ main: boolean; optional: boolean }> {
    const result = { main: false, optional: false };

    try {
      // Тест основной БД
      const testKey = 'test_' + Date.now();
      const testData: TestData = {
        message: 'Тестовая запись',
        timestamp: Date.now()
      };

      await this.setMainItem<TestData>(testKey, testData);
      const retrieved = await this.getMainItem<TestData>(testKey);

      if (retrieved && retrieved.message === testData.message) {
        result.main = true;
      }

      await this.removeMainItem(testKey);

    } catch (error) {
      console.error('Тест основной БД не пройден:', error);
    }

    // Тест опциональной БД
    if (this.optionalStore) {
      try {
        const testKey = 'test_opt_' + Date.now();
        const testData: TestData = {
          message: 'Тест опциональной БД',
          timestamp: Date.now()
        };

        await this.setOptionalItem<TestData>(testKey, testData);
        const retrieved = await this.getOptionalItem<TestData>(testKey);

        if (retrieved && retrieved.message === testData.message) {
          result.optional = true;
        }

        await this.removeOptionalItem(testKey);

      } catch (error) {
        console.error('Тест опциональной БД не пройден:', error);
      }
    }

    return result;
  }

  // ========== ОСНОВНЫЕ МЕТОДЫ РАБОТЫ С ДАННЫМИ ==========

  /**
   * Сохранить данные в основную БД
   */
  async setMainItem<T>(key: string, value: T): Promise<void> {
    await this.mainStore.setItem<T>(key, value);
  }

  /**
   * Получить данные из основной БД
   */
  async getMainItem<T>(key: string): Promise<T | null> {
    return await this.mainStore.getItem<T>(key);
  }

  /**
   * Удалить данные из основной БД
   */
  async removeMainItem(key: string): Promise<void> {
    await this.mainStore.removeItem(key);
  }

  /**
   * Очистить основную БД
   */
  async clearMainData(): Promise<void> {
    await this.mainStore.clear();
  }

  /**
   * Получить все ключи основной БД
   */
  async getMainKeys(): Promise<string[]> {
    return await this.mainStore.keys();
  }

  /**
   * Сохранить данные в опциональную БД
   */
  async setOptionalItem<T>(key: string, value: T): Promise<void> {
    if (!this.optionalStore) {
      throw new Error('Опциональная БД не создана');
    }
    await this.optionalStore.setItem<T>(key, value);
  }

  /**
   * Получить данные из опциональной БД
   */
  async getOptionalItem<T>(key: string): Promise<T | null> {
    if (!this.optionalStore) {
      throw new Error('Опциональная БД не создана');
    }
    return await this.optionalStore.getItem<T>(key);
  }

  /**
   * Удалить данные из опциональной БД
   */
  async removeOptionalItem(key: string): Promise<void> {
    if (!this.optionalStore) {
      throw new Error('Опциональная БД не создана');
    }
    await this.optionalStore.removeItem(key);
  }

  /**
   * Очистить опциональную БД
   */
  async clearOptionalData(): Promise<void> {
    if (this.optionalStore) {
      await this.optionalStore.clear();
    }
  }

  /**
   * Получить все ключи опциональной БД
   */
  async getOptionalKeys(): Promise<string[]> {
    if (!this.optionalStore) {
      return [];
    }
    return await this.optionalStore.keys();
  }

  /**
   * Очистить все данные из обеих БД
   */
  async clearAllData(): Promise<void> {
    await this.clearMainData();
    await this.clearOptionalData();
    console.log('✅ Все данные очищены');
  }

  // ========== УДОБНЫЕ МЕТОДЫ ==========

  /**
   * Сохранить пользовательские данные
   */
  async saveUserData(data: any): Promise<void> {
    await this.setMainItem('user', data);
  }

  /**
   * Получить пользовательские данные
   */
  async getUserData(): Promise<any> {
    return await this.getMainItem('user');
  }

  /**
   * Сохранить аналитику
   */
  async saveAnalytics(data: any): Promise<void> {
    await this.setOptionalItem('analytics', data);
  }

  /**
   * Получить аналитику
   */
  async getAnalytics(): Promise<any> {
    return await this.getOptionalItem('analytics');
  }

  // ========== ИНФОРМАЦИЯ И СТАТУС ==========

  /**
   * Проверить создана ли опциональная БД
   */
  hasOptionalStore(): boolean {
    return this.optionalStore !== null;
  }

  /**
   * Получить информацию о хранилищах
   */
  async getStorageInfo(): Promise<{
    main: { keysCount: number };
    optional: { keysCount: number };
  }> {
    const mainKeys = await this.getMainKeys();
    const optionalKeys = await this.getOptionalKeys();

    return {
      main: { keysCount: mainKeys.length },
      optional: { keysCount: optionalKeys.length }
    };
  }

  /**
   * Получить оценочный размер данных
   */
  async getEstimatedSize(): Promise<{ main: number; optional: number }> {
    let mainSize = 0;
    let optionalSize = 0;

    try {
      const mainKeys = await this.getMainKeys();
      for (const key of mainKeys) {
        const value = await this.getMainItem<any>(key);
        if (value) {
          mainSize += JSON.stringify(value).length;
        }
      }
    } catch (error) {
      console.error('Ошибка при расчете размера основной БД:', error);
    }

    try {
      if (this.optionalStore) {
        const optionalKeys = await this.getOptionalKeys();
        for (const key of optionalKeys) {
          const value = await this.getOptionalItem<any>(key);
          if (value) {
            optionalSize += JSON.stringify(value).length;
          }
        }
      }
    } catch (error) {
      console.error('Ошибка при расчете размера опциональной БД:', error);
    }

    return {
      main: Math.round(mainSize / 1024), // в KB
      optional: Math.round(optionalSize / 1024) // в KB
    };
  }

  /**
   * Получить список всех БД в системе
   */
  async getAllDatabases(): Promise<string[]> {
    const databases: string[] = [];

    try {
      // Способ 1: indexedDB.databases() (современные браузеры)
      if (indexedDB.databases) {
        const dbList = await indexedDB.databases();
        dbList.forEach(db => {
          if (db.name) databases.push(db.name);
        });
      }

      // Способ 2: Проверяем известные БД
      const knownDatabases = [
        this.MAIN_DB_NAME,
        this.OPTIONAL_DB_NAME
      ];

      for (const dbName of knownDatabases) {
        if (await this.databaseExists(dbName)) {
          if (!databases.includes(dbName)) {
            databases.push(dbName);
          }
        }
      }

    } catch (error) {
      console.log('Не удалось получить полный список БД:', error);
    }

    return [...new Set(databases)].sort();
  }

  // ========== СЛУЖЕБНЫЕ МЕТОДЫ УДАЛЕНИЯ ==========

  /**
   * Полностью удалить базу данных
   */
  private deleteDatabase(dbName: string): Promise<void> {
    return new Promise((resolve, reject) => {
      console.log(`Удаление БД: ${dbName}`);

      const request = indexedDB.deleteDatabase(dbName);

      request.onsuccess = () => {
        console.log(`✅ БД "${dbName}" успешно удалена`);
        resolve();
      };

      request.onerror = (event) => {
        console.error(`❌ Ошибка удаления БД "${dbName}":`, event);
        reject(new Error(`Не удалось удалить БД ${dbName}`));
      };

      request.onblocked = () => {
        console.warn(`⚠️ Удаление БД "${dbName}" заблокировано`);
        reject(new Error(`БД ${dbName} используется в другой вкладке`));
      };
    });
  }

  /**
   * Проверить и удалить БД если существует
   */
  private async deleteDatabaseIfExists(dbName: string): Promise<void> {
    try {
      if (indexedDB.databases) {
        const databases = await indexedDB.databases();
        const exists = databases.some(db => db.name === dbName);
        if (exists) {
          console.log(`🔄 Обнаружена существующая БД "${dbName}", удаляю...`);
          await this.deleteDatabase(dbName);
        }
      }
    } catch (error) {
      console.log(`Не удалось проверить существование БД "${dbName}":`, error);
      // Пробуем удалить на всякий случай
      try {
        await this.deleteDatabase(dbName);
      } catch {
        // Игнорируем ошибку
      }
    }
  }

  /**
   * Проверить существует ли БД
   */
  private databaseExists(dbName: string): Promise<boolean> {
    return new Promise((resolve) => {
      const request = indexedDB.open(dbName);

      request.onerror = () => resolve(false);

      request.onsuccess = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        db.close();
        resolve(true);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        db.close();
        indexedDB.deleteDatabase(dbName);
        resolve(true);
      };

      setTimeout(() => resolve(false), 1000);
    });
  }

  /**
   * Очистка остатков БД
   */
  private async cleanupDatabaseRemnants(dbName: string): Promise<void> {
    const possibleNames = [
      dbName,
      `_${dbName}`,
      `${dbName}_`,
      `localforage/${dbName}`
    ];

    for (const name of possibleNames) {
      try {
        await this.deleteDatabase(name);
      } catch {
        // Игнорируем ошибки
      }
    }
  }
}
