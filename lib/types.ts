export type LeaderRole = 'founder' | 'captain' | 'vice' | 'other';

export interface Leader {
  id: string;
  name: string;
  title: string;
  term: string;
  image: string;
  bio: string;
  /** 卡片照片的横向重心（object-position 的 x），不写就是居中 */
  cardX?: string;
  /** 卡片照片的纵向重心。照片很长、脸在最上面的人要写（居中裁会把脸切掉，手机的卡片更扁，更容易切到） */
  cardY?: string;
  /** 详情弹窗里照片的纵向重心 */
  modalY?: string;
  role: LeaderRole;
}

export interface Member {
  name: string;
  image: string;
}

export interface Generation {
  term: string;
  year: string;
  members: Member[];
  isCollecting?: boolean;
}

export interface Feature {
  icon: string;
  title: string;
  description: string;
}
