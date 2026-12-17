import './styles/base.css';
import './ui/members.css';
import './ui/expenses.css';
import './ui/result.css';
import { createStore } from './storage/store';
import { mount as mountMembers } from './ui/members';
import { mount as mountExpenses } from './ui/expenses';
import { mount as mountResult } from './ui/result';

const store = createStore();
mountMembers(document.getElementById('members')!, store);
mountExpenses(document.getElementById('expenses')!, store);
mountResult(document.getElementById('result')!, store);
