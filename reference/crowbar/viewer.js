import {studio} from './studio.js'
import {viewer} from '../melee/viewer.js'
import {BAR_CONTACT as contact,BAR_INTERVAL as interval,BAR_REACH as reach,BAR_DAMAGE as damage} from '../../src/crowbar-cycle.js'

viewer(studio,{hook:'Крюк',mark:'Клеймо',handle:'Хват',blade:'Лезвие'},{contact,interval,reach,damage})
