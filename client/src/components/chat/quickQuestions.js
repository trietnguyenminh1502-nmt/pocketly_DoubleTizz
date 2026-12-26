const groups = [
  {
    command: 'chi', aliases: ['chitieu'], topic: 'Chi tiêu', questions: [
      'Tổng chi tháng này là bao nhiêu?',
      'Khoản chi lớn nhất tháng này là khoản nào?',
      'Tổng chi theo danh mục tháng này là bao nhiêu?',
      'Trung bình mỗi ngày mình chi bao nhiêu trong tháng này?',
      'So sánh tổng chi tháng này với tháng trước.'
    ]
  },
  {
    command: 'thu', aliases: ['thunhap'], topic: 'Thu nhập', questions: [
      'Tổng thu tháng này là bao nhiêu?',
      'Tổng thu tháng trước là bao nhiêu?',
      'Giao dịch thu lớn nhất tháng này là giao dịch nào?',
      'Tổng thu theo ví tháng này là bao nhiêu?',
      'So sánh tổng thu tháng này với tháng trước.'
    ]
  },
  {
    command: 'giaodich', aliases: ['gd'], topic: 'Giao dịch', questions: [
      'Liệt kê giao dịch hôm nay.',
      'Liệt kê giao dịch hôm qua.',
      'Liệt kê giao dịch trong 7 ngày qua.',
      'Giao dịch nào có số tiền lớn nhất?',
      'Làm thế nào để thêm một giao dịch mới?'
    ]
  },
  {
    command: 'vi', aliases: ['vitien', 'sodu'], topic: 'Ví tiền và số dư', questions: [
      'Cho mình xem số dư hiện tại của tất cả ví.',
      'Tổng chi theo ví tháng này là bao nhiêu?',
      'Tổng thu theo ví tháng này là bao nhiêu?',
      'Tổng chi theo ví tháng trước là bao nhiêu?',
      'Làm thế nào để thêm một ví mới?'
    ]
  },
  {
    command: 'ngansach', aliases: ['ns', 'hanmuc'], topic: 'Ngân sách', questions: [
      'Ngân sách tháng này còn lại bao nhiêu?',
      'Ngân sách nào sắp chạm hạn mức tháng này?',
      'Ngân sách nào đã vượt hạn mức tháng này?',
      'Mỗi ngày mình có thể chi bao nhiêu để không vượt ngân sách tháng này?',
      'Ngân sách tháng trước của mình thế nào?'
    ]
  },
  {
    command: 'tietkiem', aliases: ['muctieu', 'tichluy'], topic: 'Tiết kiệm', questions: [
      'Tiến độ các mục tiêu tiết kiệm hiện tại thế nào?',
      'Mình còn thiếu bao nhiêu cho các mục tiêu tiết kiệm?',
      'Hạn chót của các mục tiêu tiết kiệm là khi nào?',
      'Tiết kiệm ròng tháng này là bao nhiêu?',
      'Làm thế nào để thêm một mục tiêu tiết kiệm mới?'
    ]
  },
  {
    command: 'danhmuc', aliases: ['dm'], topic: 'Danh mục', questions: [
      'Danh sách tất cả danh mục của mình là gì?',
      'Tổng chi theo danh mục tháng này thế nào?',
      'Tổng chi theo danh mục tháng trước thế nào?',
      'Danh mục chi tiêu nhiều nhất tháng này là danh mục nào?',
      'Tổng thu theo danh mục tháng này thế nào?'
    ]
  },
  {
    command: 'baocao', aliases: ['bc', 'tongquan'], topic: 'Báo cáo', questions: [
      'Báo cáo tài chính tháng này của mình thế nào?',
      'Tổng quan tài chính tháng trước của mình thế nào?',
      'So sánh thu chi tháng này với tháng trước.',
      'Tổng thu chi trong 7 ngày qua là bao nhiêu?',
      'Tổng thu chi năm nay là bao nhiêu?'
    ]
  }
];

export function getQuickQuestionMenu(input) {
  const command = input.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
  if (!/^\/(?:[a-z][a-z -]*)?$/.test(command)) return null;

  const term = command.slice(1).replace(/[ -]/g, '');
  const selected = groups.find(({ command, aliases }) => command === term || aliases.includes(term));
  if (selected) {
    return {
      title: `Câu hỏi nhanh về ${selected.topic.toLowerCase()}`,
      options: selected.questions.map(question => ({ label: question, value: question }))
    };
  }

  const matches = groups.filter(({ command, aliases }) =>
    command.startsWith(term) || aliases.some(alias => alias.startsWith(term)));
  if (!matches.length) return null;

  return {
    title: 'Lệnh hỏi nhanh',
    options: matches.map(({ command, topic }) => ({ label: topic, value: `/${command}`, shortcut: true }))
  };
}
