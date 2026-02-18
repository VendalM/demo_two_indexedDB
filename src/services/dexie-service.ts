// db.service.ts
import { Injectable } from '@angular/core';
import Dexie from 'dexie';

// Основная база данных (всегда создается)
export class MainDB extends Dexie {
  constructor() {
    super('MainDatabase');
    this.version(1).stores({
      users: '++id, name, email'
    });
  }
}

// Опциональная база данных (создается только при необходимости)
export class OptionalDB extends Dexie {
  constructor() {
    super('OptionalDatabase');
    this.version(1).stores({
      settings: '++id, key, value',
      analytics: '++id, timestamp, event'
    });
  }
}

@Injectable({
  providedIn: 'root'
})
export class DatabaseService {
  private mainDb: MainDB;
  private optionalDb: OptionalDB | null = null;

  constructor() {
    this.mainDb = new MainDB();
  }

  // Метод для инициализации опциональной БД
  async initializeOptionalDB(): Promise<void> {
    if (!this.optionalDb) {
      this.optionalDb = new OptionalDB();
      await this.optionalDb.open();
    }
  }

  // Удаление опциональной БД при отключении настройки
  async removeOptionalDB(): Promise<void> {
    if (this.optionalDb) {
      await this.optionalDb.delete();
      this.optionalDb = null;
    }
  }

  getMainDB(): MainDB {
    return this.mainDb;
  }

  getOptionalDB(): OptionalDB | null {
    return this.optionalDb;
  }
}
