import React, { useState, useReducer, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { KeyRound, Binary, FileSpreadsheet, ChevronRight, X, AlertTriangle, Calculator, Settings2, Plus, Minus, X as MultiplyIcon } from 'lucide-react';

// ==========================================
// 1. UTILIDADES MATEMÁTICAS Y CONVERSIONES
// ==========================================

const convertDecimalWithProcedure = (decimalNum, base) => {
  if (decimalNum === null || decimalNum === undefined || isNaN(decimalNum) || decimalNum === '') return null;
  const num = Number(decimalNum);
  const entera = Math.floor(Math.abs(num));
  const decimales = Math.abs(num) - entera;
  const steps = { integerSteps: [], fractionalSteps: [] };
  const hexChars = "0123456789ABCDEF";

  let cociente = entera;
  let integerResult = "";
  
  if (entera === 0) {
    steps.integerSteps.push({ dividend: 0, div: base, quotient: 0, rem: '0' });
    integerResult = "0";
  } else {
    while (cociente > 0) {
      let resto = cociente % base;
      let nuevoCociente = Math.floor(cociente / base);
      let restoStr = base === 16 ? hexChars[resto] : resto.toString();
      
      steps.integerSteps.push({ dividend: cociente, div: base, quotient: nuevoCociente, rem: restoStr });
      integerResult = restoStr + integerResult;
      cociente = nuevoCociente;
    }
  }

  let currentDec = decimales;
  let fractionalResult = "";
  const maxPrecision = base === 2 ? 8 : (base === 8 ? 4 : 3); 

  if (decimales > 0) {
    for (let i = 0; i < maxPrecision; i++) {
      if (currentDec === 0) break;
      let multi = currentDec * base;
      let intPart = Math.floor(multi);
      let intPartStr = base === 16 ? hexChars[intPart] : intPart.toString();
      
      steps.fractionalSteps.push({ op: `${currentDec.toFixed(5)} × ${base}`, result: multi.toFixed(5), digit: intPartStr });
      fractionalResult += intPartStr;
      currentDec = multi - intPart;
    }
  } else {
    fractionalResult = "0";
  }

  return { steps, finalResult: `${integerResult}${fractionalResult ? '.' + fractionalResult : ''}` };
};

const convertToDecimalWithProcedure = (numStr, fromBase) => {
  if (!numStr) return null;
  const parts = numStr.toString().toUpperCase().split('.');
  const intPart = parts[0] || '0';
  const fracPart = parts[1] || '';

  let procedureSteps = [];
  let totalDecimal = 0;

  let power = intPart.length - 1;
  for (let char of intPart) {
    let val = parseInt(char, fromBase);
    if (isNaN(val)) return null; 
    let termValue = val * Math.pow(fromBase, power);
    totalDecimal += termValue;
    procedureSteps.push(`(${val} × ${fromBase}^${power})`);
    power--;
  }

  power = -1;
  for (let char of fracPart) {
    let val = parseInt(char, fromBase);
    if (isNaN(val)) return null;
    let termValue = val * Math.pow(fromBase, power);
    totalDecimal += termValue;
    procedureSteps.push(`(${val} × ${fromBase}^${power})`);
    power--;
  }

  return { equation: procedureSteps.join(' + '), finalResult: totalDecimal };
};

// ==========================================
// 2. COMPONENTES VISUALES REUTILIZABLES
// ==========================================

const Card = ({ title, icon: Icon, children, actionButton }) => (
  <div className="bg-white rounded-2xl p-5 md:p-6 shadow-sm border border-slate-200 w-full overflow-hidden">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-slate-100 rounded-lg text-slate-700 flex-shrink-0">
          {Icon && <Icon className="w-5 h-5" />}
        </div>
        <h2 className="text-lg md:text-xl font-bold text-slate-800 tracking-tight font-grotesk">{title}</h2>
      </div>
      {actionButton && <div>{actionButton}</div>}
    </div>
    {children}
  </div>
);

const StaircaseDivision = ({ steps }) => {
  if (!steps || steps.length === 0) return null;
  return (
    <div className="font-mono text-sm md:text-lg overflow-x-auto p-4 md:p-6 bg-white rounded-xl border border-slate-200">
      <div className="flex flex-col min-w-max">
        {steps.map((s, i) => (
          <div key={i} className="flex items-start" style={{ paddingLeft: `${i * 3}rem` }}>
            <div className="w-6 md:w-8 text-right text-accent font-bold mr-2 md:mr-3 pt-0.5">
              {i > 0 ? steps[i-1].rem : ''}
            </div>
            <div className="text-slate-800 font-semibold tracking-widest mr-1 md:mr-2 pt-0.5 min-w-[2.5rem] md:min-w-[3rem]">
              {s.dividend}
            </div>
            <div className="border-l-2 border-b-2 border-slate-400 pl-2 md:pl-3 pr-3 md:pr-4 pb-1 text-brand font-black">
              {s.div}
            </div>
          </div>
        ))}
        <div className="flex items-start" style={{ paddingLeft: `${steps.length * 3}rem` }}>
          <div className="w-6 md:w-8 text-right text-accent font-black mr-2 md:mr-3 pt-1 text-base md:text-xl">
            {steps[steps.length - 1].rem}
          </div>
          <div className="text-brand font-black tracking-widest bg-brand-light px-2 py-1 md:px-3 rounded-md border border-brand/20">
            {steps[steps.length - 1].quotient}
          </div>
        </div>
      </div>
    </div>
  );
};

// Visualizador Híbrido: Alineación para Suma/Resta y PRODUCTOS PARCIALES para Multiplicación
const ManualOperationProcedure = ({ type, numbers, resultString, base }) => {
  const validNumbers = numbers.filter(n => n !== '' && n !== '.');
  if (validNumbers.length < 2) return <p className="text-slate-400 text-sm text-center">Agrega más números para operar.</p>;
  
  // LOGICA EXCLUSIVA PARA MULTIPLICACIÓN (A MANO)
  if (type === 'mult') {
    const num1 = validNumbers[0];
    const num2 = validNumbers[1];

    const dec1 = num1.includes('.') ? num1.split('.')[1].length : 0;
    const dec2 = num2.includes('.') ? num2.split('.')[1].length : 0;
    const totalDecs = dec1 + dec2;

    const clean1 = num1.replace('.', '');
    const clean2 = num2.replace('.', '');

    const val1 = parseInt(clean1, base);
    const partials = [];

    // Generar productos parciales multiplicando dígito a dígito de derecha a izquierda
    for (let i = clean2.length - 1; i >= 0; i--) {
      const dStr = clean2[i];
      const dVal = parseInt(dStr, base);
      const pVal = val1 * dVal;
      partials.push({
        str: pVal.toString(base).toUpperCase(),
        shift: clean2.length - 1 - i // Espacios que se rueda a la izquierda
      });
    }

    // Calcular el resultado exacto de num1 * num2 para mostrarlo debajo de la raya
    const v1Base10 = base === 10 ? Number(num1) : (convertToDecimalWithProcedure(num1, base)?.finalResult || 0);
    const v2Base10 = base === 10 ? Number(num2) : (convertToDecimalWithProcedure(num2, base)?.finalResult || 0);
    const localProd10 = v1Base10 * v2Base10;
    
    let localProdStr = '';
    if (base === 10) {
      localProdStr = String(Math.round(localProd10 * 1000000) / 1000000);
    } else {
      localProdStr = convertDecimalWithProcedure(Math.abs(localProd10), base)?.finalResult || '0';
    }

    const maxLen = Math.max(
      num1.length,
      num2.length + 2,
      ...partials.map(p => p.str.length + p.shift),
      localProdStr.length
    );

    return (
      <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 flex justify-center overflow-x-auto">
        <div className="font-mono text-xl md:text-2xl text-right tracking-widest text-slate-800 flex flex-col items-end min-w-max uppercase">
          <div>{num1.padStart(maxLen, '\u00A0')}</div>
          <div className="flex gap-4 border-b-2 border-slate-400 mb-2 pb-2 w-full justify-end">
            <span className="text-slate-400">×</span>
            <span>{num2.padStart(maxLen - 2, '\u00A0')}</span>
          </div>

          {/* Renderizado de los Productos Parciales */}
          {partials.map((p, idx) => (
            <div key={idx} className={idx === partials.length - 1 ? "border-b-2 border-slate-400 mb-2 pb-2 w-full text-right" : "w-full text-right"}>
              {(p.str + '\u00A0'.repeat(p.shift)).padStart(maxLen, '\u00A0')}
            </div>
          ))}

          <div className="font-black text-brand w-full text-right">
            {localProdStr.padStart(maxLen, '\u00A0')}
          </div>

          <div className="mt-4 flex flex-col items-end text-xs text-slate-500 font-sans normal-case tracking-normal max-w-sm text-right bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
            <p className="font-bold text-slate-700 mb-1">Guía del Procedimiento:</p>
            <p>1. Multiplicar factores ignorando la coma.</p>
            <p>2. Decimales factor superior: <span className="font-bold text-brand">{dec1}</span> | Inferior: <span className="font-bold text-brand">{dec2}</span>.</p>
            <p>3. En el resultado final se mueve la coma <span className="font-bold text-brand">{totalDecs}</span> posiciones a la izquierda.</p>
            {validNumbers.length > 2 && (
              <p className="text-accent font-bold mt-2 pt-2 border-t border-slate-200">
                * Resultado Total (con otros factores extras): {resultString}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // LOGICA PARA SUMA Y RESTA (Alineación por punto decimal)
  const symbol = type === 'add' ? '+' : '-';
  const alignDecimals = (strList) => {
    let maxDec = 0;
    strList.forEach(s => {
      const parts = String(s).split('.');
      if (parts[1] && parts[1].length > maxDec) maxDec = parts[1].length;
    });

    return strList.map(s => {
      const str = String(s);
      if (!str.includes('.')) return maxDec > 0 ? str + '.' + '0'.repeat(maxDec) : str;
      const parts = str.split('.');
      return parts[0] + '.' + parts[1].padEnd(maxDec, '0');
    });
  };

  const allStrings = [...validNumbers, resultString || '0'];
  const padded = alignDecimals(allStrings);
  const formatResult = padded.pop(); 
  const formatNumbers = padded;
  const maxLen = Math.max(...formatNumbers.map(n => n.length), formatResult.length);

  return (
    <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 flex justify-center overflow-x-auto">
      <div className="font-mono text-2xl text-right tracking-widest text-slate-800 flex flex-col items-end min-w-max uppercase">
        {formatNumbers.map((num, idx) => (
          <div key={idx} className="flex gap-4">
            <span className="text-slate-400">{idx === formatNumbers.length - 1 ? symbol : ' '}</span>
            <span>{num.padStart(maxLen, '\u00A0')}</span>
          </div>
        ))}
        <div className="w-full h-0.5 bg-slate-400 my-2"></div>
        <div className="font-black text-brand flex gap-4">
          <span>{' '}</span>
          <span>{formatResult.padStart(maxLen, '\u00A0')}</span>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 3. APP PRINCIPAL
// ==========================================

function App() {
  const [config, dispatch] = useReducer((state, action) => {
    switch (action.type) {
      case 'UPDATE_DIGIT':
        if (!/^[0-9]?$/.test(action.payload.value)) return state;
        const newDigits = [...state.digits];
        newDigits[action.payload.index] = action.payload.value;
        return { ...state, digits: newDigits, error: null };
      case 'UPDATE_LETTER':
        const val = action.payload.value.toLowerCase().charAt(0);
        if (val && state.letters.includes(val) && state.letters.indexOf(val) !== action.payload.index) {
          return { ...state, error: `La letra "${val.toUpperCase()}" ya está asignada a otra caja.` };
        }
        const newLetters = [...state.letters];
        newLetters[action.payload.index] = val;
        return { ...state, letters: newLetters, error: null };
      default: return state;
    }
  }, {
    digits: ['1', '2', '3', '4', '5', '6', '7', '8'],
    letters: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
    error: null
  });

  const [patron, setPatron] = useState('');
  const [inputNumber, setInputNumber] = useState('');
  const [inputBase, setInputBase] = useState(10); 
  const [activeModal, setActiveModal] = useState(null); 

  const [isOpModalOpen, setIsOpModalOpen] = useState(false);
  const [opBase, setOpBase] = useState(10); 
  const [opType, setOpType] = useState('add'); 
  const [opInputs, setOpInputs] = useState(['', '']);

  const handlePatronChange = (e) => {
    const val = e.target.value;
    if ((val.match(/[,\.]/g) || []).length > 1) return;
    setPatron(val);
  };

  const patternMap = useMemo(() => {
    let raw = '';
    let hasComma = false;
    for (let char of patron.toLowerCase()) {
      if ((char === ',' || char === '.') && !hasComma) {
        raw += '.';
        hasComma = true;
      } else {
        const index = config.letters.indexOf(char);
        if (index !== -1) {
          raw += config.digits[index] || '0';
        } else {
          raw += char;
        }
      }
    }
    return raw || '0';
  }, [patron, config.digits, config.letters]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      setInputBase(10); 
      setInputNumber(patternMap === '0' || patternMap === '.' ? '' : patternMap);
    }
  };

  const conversions = useMemo(() => {
    if (!inputNumber) return null;
    let base10Value = inputNumber;
    let procToDecimal = null;

    if (inputBase !== 10) {
      const conversionData = convertToDecimalWithProcedure(inputNumber, inputBase);
      if (!conversionData) return null; 
      base10Value = conversionData.finalResult;
      procToDecimal = conversionData.equation;
    }

    return {
      toDecProc: procToDecimal,
      decimalValue: base10Value,
      bin: inputBase === 2 ? null : convertDecimalWithProcedure(base10Value, 2),
      oct: inputBase === 8 ? null : convertDecimalWithProcedure(base10Value, 8),
      hex: inputBase === 16 ? null : convertDecimalWithProcedure(base10Value, 16),
      dec: inputBase === 10 ? null : { finalResult: base10Value } 
    };
  }, [inputNumber, inputBase]);

  const openModal = (baseType) => setActiveModal(baseType);
  const closeModal = () => setActiveModal(null);

  const BaseCard = ({ title, type, data, isSourceBase }) => {
    if (isSourceBase) return null; 
    return (
      <div className="bg-slate-50 border border-slate-200 hover:border-brand/30 rounded-xl p-4 md:p-5 transition-colors group">
        <div className="flex justify-between items-start mb-3">
          <h4 className="font-bold text-slate-500 text-[10px] md:text-xs tracking-widest">{title}</h4>
          {data && (
            <button 
              onClick={() => openModal(type)}
              className="text-[10px] md:text-xs font-semibold text-brand bg-white border border-slate-200 px-2 py-1 md:px-3 rounded-md hover:bg-slate-100 transition-colors flex items-center gap-1 cursor-pointer"
            >
              Detalle <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>
        <p className="font-grotesk text-xl md:text-2xl font-bold text-slate-800 break-all uppercase">
          {data ? data.finalResult : '---'}
        </p>
      </div>
    );
  };

  const handleOpBaseChange = (newBase) => {
    setOpBase(newBase);
    setOpInputs(['', '']); 
  };

  const handleOpInputChange = (index, value) => {
    let val = value.toUpperCase();
    if (opBase === 2) val = val.replace(/[^01.]/g, '');
    else if (opBase === 8) val = val.replace(/[^0-7.]/g, '');
    else if (opBase === 10) val = val.replace(/[^0-9.]/g, '');
    else if (opBase === 16) val = val.replace(/[^0-9A-F.]/g, '');

    if ((val.match(/\./g) || []).length > 1) return;
    const newInputs = [...opInputs];
    newInputs[index] = val;
    setOpInputs(newInputs);
  };

  const addOpInput = () => setOpInputs([...opInputs, '']);
  const removeOpInput = (index) => setOpInputs(opInputs.filter((_, i) => i !== index));

  const opResultData = useMemo(() => {
    const validInputs = opInputs.filter(n => n !== '' && n !== '.');
    if (validInputs.length < 2) return { resultBase10: 0, resultString: '' };

    const values10 = validInputs.map(str => {
      if (opBase === 10) return Number(str);
      const conv = convertToDecimalWithProcedure(str, opBase);
      return conv ? conv.finalResult : 0;
    });

    let final10 = values10.reduce((acc, curr, idx) => {
      if (idx === 0) return curr;
      if (opType === 'add') return acc + curr;
      if (opType === 'sub') return acc - curr;
      if (opType === 'mult') return acc * curr;
      return acc;
    }, values10[0]);

    let finalStr = '';
    let isNegative = final10 < 0;
    
    if (opBase === 10) {
      finalStr = String(Math.round(final10 * 1000000) / 1000000);
    } else {
      const conv = convertDecimalWithProcedure(Math.abs(final10), opBase);
      finalStr = conv ? (isNegative ? '-' : '') + conv.finalResult : '0';
    }

    return { resultBase10: final10, resultString: finalStr };
  }, [opInputs, opType, opBase]);

  const transferToEngine = () => {
    setInputBase(opBase);
    setInputNumber(opResultData.resultString.replace('-', '')); 
    setIsOpModalOpen(false);
  };


  return (
    <div className="min-h-screen p-4 md:p-10 font-sans max-w-7xl mx-auto">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 mb-8 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-3 h-8 bg-brand rounded-sm"></div>
          <h1 className="text-3xl font-black tracking-tighter text-slate-800 font-grotesk">
            Sharkk.
          </h1>
        </div>
        <button 
          onClick={() => setIsOpModalOpen(true)}
          className="flex items-center justify-center gap-2 bg-slate-800 text-white px-5 py-2.5 rounded-xl font-medium text-sm hover:bg-slate-700 transition-colors shadow-sm"
        >
          <Calculator className="w-4 h-4" /> Laboratorio de Operaciones
        </button>
      </header>

      <div className="space-y-6">
        <Card title="Configuración de Matriz (Cédula)" icon={KeyRound}>
          <div className="grid grid-cols-4 md:grid-cols-8 gap-2 md:gap-3">
            {config.digits.map((digito, i) => (
              <div key={i} className="bg-slate-50 p-2 md:p-3 rounded-lg border border-slate-200 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand transition-all">
                <input 
                  type="text" maxLength="1" value={config.letters[i]} 
                  onChange={(e) => dispatch({ type: 'UPDATE_LETTER', payload: { index: i, value: e.target.value } })}
                  className="w-full text-center bg-transparent text-xs md:text-sm font-bold text-slate-500 uppercase outline-none mb-2"
                />
                <div className="w-full h-px bg-slate-200 mb-2" />
                <input 
                  type="text" maxLength="1" value={digito} 
                  onChange={(e) => dispatch({ type: 'UPDATE_DIGIT', payload: { index: i, value: e.target.value } })}
                  className="w-full text-center bg-transparent text-xl md:text-2xl font-black text-slate-800 outline-none font-grotesk"
                />
              </div>
            ))}
          </div>
          
          <AnimatePresence>
            {config.error && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-4">
                <div className="flex items-center gap-2 text-accent bg-accent/10 px-4 py-3 rounded-lg border border-accent/20">
                  <AlertTriangle className="w-5 h-5" />
                  <p className="text-sm font-medium">{config.error}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <Card title="Traductor de Patrones" icon={FileSpreadsheet}>
              <div className="space-y-2 mb-6">
                <label className="text-sm font-medium text-slate-500">Ingresa el patrón y presiona ENTER</label>
                <input 
                  type="text" value={patron} onChange={handlePatronChange} onKeyDown={handleKeyDown}
                  placeholder="Ej: abcd,df"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-slate-800 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand outline-none transition-all font-mono text-lg"
                />
              </div>
              <div className="bg-slate-50 p-6 rounded-lg border border-slate-200 text-center md:text-left">
                <h4 className="text-xs text-slate-500 font-medium uppercase tracking-widest mb-2">Equivalencia Decimal</h4>
                <div className="text-4xl font-black text-slate-800 font-grotesk tracking-tight">{patternMap}</div>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-7">
            <Card 
              title="Motor de Conversión" 
              icon={Binary}
              actionButton={
                <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                  <span className="text-xs font-medium text-slate-500 pl-2">Base Entrada:</span>
                  <select 
                    value={inputBase} 
                    onChange={(e) => { setInputBase(Number(e.target.value)); setInputNumber(''); }}
                    className="bg-white border border-slate-200 text-slate-700 text-xs rounded-md px-2 py-1 outline-none font-bold"
                  >
                    <option value={10}>Decimal</option>
                    <option value={2}>Binario</option>
                    <option value={8}>Octal</option>
                    <option value={16}>Hexadecimal</option>
                  </select>
                </div>
              }
            >
              <div className="space-y-2 mb-6">
                <input 
                  type="text" value={inputNumber} 
                  onChange={(e) => {
                    let val = e.target.value.toUpperCase();
                    if (inputBase === 2) val = val.replace(/[^01.]/g, '');
                    else if (inputBase === 8) val = val.replace(/[^0-7.]/g, '');
                    else if (inputBase === 10) val = val.replace(/[^0-9.]/g, '');
                    else if (inputBase === 16) val = val.replace(/[^0-9A-F.]/g, '');
                    if ((val.match(/\./g) || []).length > 1) return;
                    setInputNumber(val);
                  }}
                  placeholder={inputBase === 10 ? "0.00" : inputBase === 16 ? "A.F" : "0"}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 md:py-4 text-slate-800 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand outline-none transition-all font-grotesk text-2xl md:text-3xl font-bold uppercase"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-3 md:gap-4">
                <BaseCard title="DECIMAL (Base 10)" type="dec" data={conversions?.dec} isSourceBase={inputBase === 10} />
                <BaseCard title="BINARIO (Base 2)" type="bin" data={conversions?.bin} isSourceBase={inputBase === 2} />
                <BaseCard title="OCTAL (Base 8)" type="oct" data={conversions?.oct} isSourceBase={inputBase === 8} />
                <BaseCard title="HEXADECIMAL (Base 16)" type="hex" data={conversions?.hex} isSourceBase={inputBase === 16} />
              </div>
            </Card>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {activeModal && conversions && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 10 }}
              className="bg-slate-50 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="flex justify-between items-center p-4 md:p-5 bg-white border-b border-slate-200">
                <h3 className="text-lg md:text-xl font-bold font-grotesk text-slate-800">
                  Procedimiento {activeModal === 'bin' ? 'Binario' : activeModal === 'oct' ? 'Octal' : activeModal === 'hex' ? 'Hexadecimal' : 'a Decimal'}
                </h3>
                <button onClick={closeModal} className="p-1.5 text-slate-400 hover:text-slate-700 bg-slate-100 rounded-md transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-4 md:p-6 overflow-y-auto space-y-8">
                {inputBase !== 10 && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">1. Conversión a Decimal (Polinomio)</h4>
                    <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 overflow-x-auto">
                      <p className="font-mono text-sm md:text-base text-slate-700 whitespace-nowrap">
                        = {conversions.toDecProc}
                      </p>
                      <p className="font-mono text-lg font-bold text-brand mt-3">
                        = {conversions.decimalValue} (Base 10)
                      </p>
                    </div>
                  </div>
                )}

                {activeModal !== 'dec' && (
                  <>
                    <div>
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">
                        {inputBase !== 10 ? '2. ' : ''}Parte Entera (Divisiones)
                      </h4>
                      <StaircaseDivision steps={conversions[activeModal]?.steps.integerSteps} />
                    </div>

                    {conversions[activeModal]?.steps.fractionalSteps.length > 0 && (
                      <div>
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">
                           {inputBase !== 10 ? '3. ' : ''}Parte Decimal (Multiplicaciones)
                        </h4>
                        <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 overflow-x-auto">
                           <ul className="font-mono text-xs md:text-sm space-y-2 min-w-max">
                            {conversions[activeModal].steps.fractionalSteps.map((s, i) => (
                              <li key={i} className="flex items-center border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                                <span className="text-slate-500 w-28 md:w-32">{s.op}</span>
                                <span className="text-slate-400 mx-2 md:mx-3">=</span>
                                <span className="text-slate-800 font-semibold w-20 md:w-24">{s.result}</span>
                                <span className="text-brand font-bold bg-brand/10 px-2 py-0.5 rounded ml-2">
                                  Dígito: {s.digit}
                               </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 10 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="flex justify-between items-center p-5 border-b border-slate-200">
                <h3 className="text-xl font-bold font-grotesk text-slate-800 flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-brand" /> Laboratorio Multi-Base
                </h3>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                    <span className="text-xs font-medium text-slate-500 pl-2">Base:</span>
                    <select 
                      value={opBase} 
                      onChange={(e) => handleOpBaseChange(Number(e.target.value))}
                      className="bg-white border border-slate-200 text-brand text-xs rounded-md px-2 py-1 outline-none font-bold"
                    >
                      <option value={10}>Decimal</option>
                      <option value={2}>Binario</option>
                      <option value={8}>Octal</option>
                      <option value={16}>Hexadecimal</option>
                    </select>
                  </div>
                  <button onClick={() => setIsOpModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700 bg-slate-100 rounded-md">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              
              <div className="p-6 overflow-y-auto space-y-8 flex-1 grid md:grid-cols-2 gap-8 bg-slate-50">
                <div className="space-y-6">
                  <div className="flex bg-slate-200 p-1 rounded-lg">
                    {[{id: 'add', n: 'Suma'}, {id: 'sub', n: 'Resta'}, {id: 'mult', n: 'Multi'}].map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => setOpType(tab.id)}
                        className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${opType === tab.id ? 'bg-white shadow-sm text-brand' : 'text-slate-500 hover:text-slate-700'}`}
                      >
                        {tab.n}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Números a operar ({opBase === 10 ? 'Dec' : opBase === 2 ? 'Bin' : opBase === 8 ? 'Oct' : 'Hex'})</label>
                    {opInputs.map((num, i) => (
                      <div key={i} className="flex gap-2">
                        <input 
                          type="text" value={num} onChange={(e) => handleOpInputChange(i, e.target.value)}
                          placeholder={opBase === 16 ? "A.F" : opBase === 2 ? "1.01" : "0.00"}
                          className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 font-mono focus:ring-2 focus:ring-brand/20 focus:border-brand outline-none uppercase"
                        />
                        {opInputs.length > 2 && (
                          <button onClick={() => removeOpInput(i)} className="p-2 text-accent bg-accent/10 rounded-lg hover:bg-accent/20">
                            <Minus className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button onClick={addOpInput} className="w-full py-2 text-sm font-bold text-brand bg-white border border-brand/20 rounded-lg hover:bg-brand/5 flex items-center justify-center gap-2 transition-colors">
                      <Plus className="w-4 h-4" /> Agregar Número
                    </button>
                  </div>
                </div>

                <div className="space-y-6">
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest text-center">Procedimiento Manual</h4>
                  
                  <ManualOperationProcedure type={opType} numbers={opInputs} resultString={opResultData.resultString} base={opBase} />

                  <button 
                    onClick={transferToEngine}
                    disabled={opInputs.filter(n => n !== '').length < 2}
                    className="w-full py-4 text-center font-bold text-white bg-brand hover:bg-brand-dark rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-brand/20 flex justify-center items-center gap-2"
                  >
                    Convertir Resultado Final <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

export default App;