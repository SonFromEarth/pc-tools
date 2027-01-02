// quiz.js — викторина «Проверьте себя» для новичков: сборка и обслуживание ПК.
// Один файл, без зависимостей. Подсчёт отделён от рендера и к DOM не обращается.

var QUIZ = [
  {
    q: "Что вы проверяете в первую очередь перед установкой процессора?",
    options: [
      "Совпадает ли сокет процессора и материнской платы",
      "Сколько вентиляторов стоит в корпусе",
      "Какая наклейка на кулере",
      "Каким цветом отмечены слоты памяти"
    ],
    correct: 0
  },
  {
    q: "Планка памяти нового поколения не входит в слот платы до конца. Как вы поступите?",
    options: [
      "Нажмёте сильнее, пока не встанет",
      "Проверите, совпадают ли поколения памяти, и при несовпадении не будете давить",
      "Срежете выступающий край планки",
      "Повернёте планку на девяносто градусов и нажмёте"
    ],
    correct: 1
  },
  {
    q: "Как включить двухканальный режим памяти на плате с четырьмя слотами?",
    options: [
      "Поставить обе планки в любые соседние слоты",
      "Поставить обе планки в один слот через переходник",
      "Поставить планки в слоты, которые плата помечает как один канал, — обычно через один",
      "Поставить обе планки в слоты разных цветов наугад"
    ],
    correct: 2
  },
  {
    q: "Вы собираете систему с запасом по мощности. Как выбрать блок питания?",
    options: [
      "Ровно по сумме потребления всех деталей, без запаса",
      "С заметным запасом, а не впритык к сумме потребления",
      "Самый маленький из тех, что влезают в корпус",
      "Такой, у которого больше вентиляторов"
    ],
    correct: 1
  },
  {
    q: "Чем вы подключаете питание процессора на материнской плате?",
    options: [
      "Широким плоским разъёмом от видеокарты",
      "Отдельным разъёмом питания процессора с платы блока питания",
      "Тем же кабелем, что и корпусные вентиляторы",
      "Любым свободным кабелем, если он подходит по форме"
    ],
    correct: 1
  },
  {
    q: "Как вы наносите термопасту на крышку процессора?",
    options: [
      "Сплошным толстым слоем, чтобы выдавилось по краям",
      "Горошиной в центре — крышка прижмёт и раздаст её сама",
      "Полосой по диагонали крышки",
      "Тонким слоем по всей плате вокруг сокета"
    ],
    correct: 1
  },
  {
    q: "Как вы чистите внутренности корпуса от пыли?",
    options: [
      "Пылесосом с щёткой вплотную к плате",
      "Мягкой кистью и струёй воздуха, не касаясь платы насадкой",
      "Мокрой тряпкой по контактам",
      "Тряской корпуса, пока пыль не осыплется"
    ],
    correct: 1
  },
  {
    q: "В каком порядке вы собираете систему, чтобы потом не разбирать?",
    options: [
      "Сначала корпус, потом всё остальное через боковое окно",
      "Процессор, память и кулер на плату — до установки платы в корпус",
      "Сначала все кабели в корпусе, потом плата сверху",
      "Сначала видеокарта в корпус, затем плата под неё"
    ],
    correct: 1
  },
  {
    q: "Вы сняли боковую крышку и собираетесь трогать платы. Что вы делаете перед этим?",
    options: [
      "Трёте руки шерстяной тканью, чтобы снять заряд",
      "Касаетесь неокрашенного металла корпуса, чтобы сравнять заряд",
      "Кладёте плату на ковёр лицевой стороной вниз",
      "Работаете в шерстяных носках на сухом полу"
    ],
    correct: 1
  },
  {
    q: "После апгрейда видеокарты прирост почти незаметен. Что вы проверите раньше всего?",
    options: [
      "Не упирается ли производительность в другую деталь — например, в процессор",
      "Не потемнел ли металл разъёмов",
      "Достаточно ли громко шумит вентилятор видеокарты",
      "Совпадает ли цвет новой карты с корпусом"
    ],
    correct: 0
  },
  {
    q: "Высокий кулер не влезает под крышку корпуса. Когда вы это выясняете?",
    options: [
      "После покупки, когда корпус уже собран",
      "До покупки — сверив высоту кулера и допустимую высоту в корпусе",
      "Никогда: любой кулер встаёт в любой корпус",
      "Только если снять вентилятор с кулера"
    ],
    correct: 1
  },
  {
    q: "Плата в корпусе лежит на стойках. Как вы её крепите?",
    options: [
      "Плотно притягиваете каждый винт до упора",
      "Кладёте плату на все стойки, какие нашлись, включая лишние под ней",
      "Ставите плату только на стойки под её отверстиями и затягиваете винты без усилия до упора",
      "Не ставите стойки вовсе — плата лежит прямо на металл"
    ],
    correct: 2
  }
];

// Подсчёт результата. К DOM не обращается, ничего не рисует.
// answers — массив выбранных индексов по порядку вопросов.
function computeScore(answers) {
  var total = QUIZ.length;
  var correct = 0;
  for (var i = 0; i < total && i < answers.length; i++) {
    if (answers[i] === QUIZ[i].correct) {
      correct++;
    }
  }
  return { correct: correct, total: total };
}

// Самопроверка подсчёта: пять разных случаев, включая пропуски.
(function selfCheck() {
  var allCorrect = QUIZ.map(function (item) { return item.correct; });
  var allWrong = QUIZ.map(function (item) { return (item.correct + 1) % 4; });
  var partial = [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1];
  var withGaps = [0, undefined, 2, undefined, 0, undefined, 2, undefined, 0, undefined, 2, undefined];

  console.assert(computeScore([]).correct === 0, "пустой массив ответов — ноль верных");
  console.assert(computeScore(allCorrect).correct === 12 && computeScore(allCorrect).total === 12, "все двенадцать верных — двенадцать из двенадцати");
  console.assert(computeScore(allWrong).correct === 0, "все двенадцать неверных — ноль верных");
  console.assert(computeScore(partial).correct === 5, "частичный ответ — верны только совпавшие позиции");
  console.assert(computeScore(withGaps).correct === 2, "ответ с пропусками — undefined не засчитывается как верный");
  console.assert(computeScore([0]).total === 12, "короткий массив — общее число вопросов не меняется");
})();

// Рендер. Ищет контейнер id="quiz" и рисует вопросы кнопками.
// По клику запоминает выбор, в конце показывает «X из 12» и короткий комментарий.
(function renderQuiz() {
  var container = document.getElementById("quiz");
  if (!container) {
    return;
  }

  var current = 0;
  var answers = [];

  function commentFor(score) {
    if (score.correct >= 11) {
      return "Отлично — вы уверенно обращаетесь с комплектующими.";
    }
    if (score.correct >= 8) {
      return "Хорошо — пара тем стоит повторить.";
    }
    if (score.correct >= 5) {
      return "Неплохо — гайды по сборке и охлаждению на сайте помогут.";
    }
    return "Пройдите ещё раз — вопросы короткие, а польза заметная.";
  }

  function renderQuestion() {
    container.textContent = "";

    var progress = document.createElement("p");
    progress.textContent = "Вопрос " + (current + 1) + " из " + QUIZ.length;
    container.appendChild(progress);

    var title = document.createElement("p");
    title.textContent = QUIZ[current].q;
    container.appendChild(title);

    QUIZ[current].options.forEach(function (text, index) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.addEventListener("click", function () {
        answers[current] = index;
        current++;
        if (current < QUIZ.length) {
          renderQuestion();
        } else {
          renderResult();
        }
      });
      container.appendChild(button);
    });
  }

  function renderResult() {
    container.textContent = "";
    var score = computeScore(answers);

    var result = document.createElement("p");
    result.textContent = score.correct + " из " + score.total;
    container.appendChild(result);

    var note = document.createElement("p");
    note.textContent = commentFor(score);
    container.appendChild(note);

    var again = document.createElement("button");
    again.type = "button";
    again.textContent = "Пройти ещё раз";
    again.addEventListener("click", function () {
      current = 0;
      answers = [];
      renderQuestion();
    });
    container.appendChild(again);
  }

  renderQuestion();
})();