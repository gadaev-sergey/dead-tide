import {studio} from './studio.js'
import {viewer} from '../melee/viewer.js'
import {AXE_CONTACT as contact,AXE_INTERVAL as interval,AXE_REACH as reach,AXE_DAMAGE as damage} from '../../src/melee.js'

viewer(studio,{head:'Голова',blade:'Лезвие',neck:'Шейка',handle:'Хват'},{contact,interval,reach,damage})
