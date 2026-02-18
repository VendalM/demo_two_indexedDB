import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './form.component.html',
  styleUrls: ['./form.component.scss']
})
export class FormComponent {

  constructor() {
    const tryOne = this.getNumberOfGames(7);
    const tryTwo = this.getNumberOfGames(14);
    console.log(tryOne, tryTwo);
    this.getAllPossibleResults();
  }

  private getAllPossibleResults() {
    let sum = 0;
    for (let i = 2; i <= 100; i++) {
      sum += this.getNumberOfGames(i);
    }
    console.log(sum);
  }

  /**
   * Рекурсивная функция подсчета количества игр в турнире
   * @param x - количество команд в турнире
   * @returns общее количество игр для определения победителя
   */
  private getNumberOfGames(x: number): number {
    if (x < 1 || x > 100) {
      throw new Error('Количество команд должно быть от 1 до 100');
    }

    if (x <= 1) {
      return 0;
    }

    if (x % 2 === 0) {
      return x / 2 + this.getNumberOfGames(x / 2);
    } else {
      return (x - 1) / 2 + this.getNumberOfGames((x - 1) / 2 + 1);
    }
  }
}
