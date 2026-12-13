import {Oscillator, Mono} from "../models/oscillator.js";
import Receiver from "../models/receiver.js";
import Space from "../models/space.js";

import { init3d, show3d} from "../view/view3d.js";
import { init2d, show2d, grayLine2d, clearCanvas2d, grayRect2d} from "../view/view2d.js";
import Bar from "../models/bar.js";
import { getParams } from "./params.js";
import { sceneToJson, restoreSceneFromJson } from "./utils.js";


const canvas2d = (document.getElementById("canvas2d") as HTMLCanvasElement)!;
const canvas3d = (document.getElementById("canvas3d") as HTMLCanvasElement)!;
const modeElement = (document.getElementById("mode") as HTMLInputElement)!;
const timeElement = (document.getElementById("time") as HTMLInputElement)!;
const infoElement = (document.getElementById("info") as HTMLInputElement)!;

export let zScale = 50;

let show = show2d;


enum Mode {
    Inf, Osc, Rec, Sto, Del
}

enum ViewMode {
    Two, Three
}

export default class Controller 
{
    space: Space;
    timer: ReturnType<typeof setInterval> | 0 = 0;
    viewMode: ViewMode = ViewMode.Two;

    constructor() {
        const ps = getParams("infoParams");   // "size: 500, k: 0.49, loss: 0.0"
        this.space = new Space(ps.size, ps.k, ps.loss); 
        this.addHandlers();
        this.addMouseHandlers(canvas2d);
        this.addDataHandlers();
        this.initCanvases();

        // події для отримання первісних значень з елементів UI
        (document.getElementById("infoParams")as HTMLInputElement).dispatchEvent(new Event('change'));
        (document.getElementById("oscilParams")as HTMLInputElement).dispatchEvent(new Event('change'));
        (document.getElementById("receiverParams")as HTMLInputElement).dispatchEvent(new Event('change'));
        (document.getElementById("mode") as HTMLInputElement).dispatchEvent(new Event('change'));

    }

    get mode(): Mode 
    {
        switch(modeElement.value) {
            case "Osc": return Mode.Osc;
            case "Sto": return Mode.Sto;           
            case "Rec": return Mode.Rec;            
            case "Del": return Mode.Del;
            default: return Mode.Inf;           
        }       
    }

    initCanvases() {        
        const n = this.space.size;
        document.documentElement.style.setProperty('--canvas-width', 2*n +'px');
        document.documentElement.style.setProperty('--canvas-height', 2*n +'px');
        init2d(n);
        init3d(n);
        show(this.space);
    }     

    // повертає серіалізовану модель у вигляді рядку JSON
    getCurrentModelAsJson(): string {
        return sceneToJson(this.space);
    }


    // оновлює модель з рядку JSON
    setCurrentModelWithJson(jsonStr: string ) {
        restoreSceneFromJson(jsonStr, this.space);
        this.stop();
        this.space.time = 0;  
        show(this.space);
    }


    addDataHandlers() 
    {
        const sceneSelect = <HTMLSelectElement>document.getElementById("sceneSelect");
        const sceneName = <HTMLInputElement>document.getElementById("sceneName");
        const saveSceneButton = <HTMLButtonElement>document.getElementById("saveSceneButton");
        const removeSceneButton = <HTMLButtonElement>document.getElementById("removeSceneButton");

        function fillSavedSelect() {
            const keys = Object.keys(localStorage);
            keys.sort();
            sceneSelect.innerHTML = "";
            // Add options to savedSelect element. One option for every key.
            keys.forEach((key) => {
                const option = document.createElement("option");
                option.value = key;
                option.textContent = key;
                sceneSelect.appendChild(option);
            });
        }

        // Зберегти сцену в базі даних
        //
        saveSceneButton.addEventListener("click", () => {
            if (!sceneName.value) 
                return;
            const script = this.getCurrentModelAsJson();          
            localStorage.setItem(sceneName.value, script);
            fillSavedSelect();
        });
        
        // Завантажити сцену з бази даних
        // 
        sceneSelect.addEventListener("click",   () => {
            let key = sceneSelect.selectedOptions[0].value;
            const val = localStorage.getItem(key);
            if (val) {
                this.setCurrentModelWithJson(val);
            } else {
                alert("No script");
            }
        });     
 
        // Видалити сцену з бази даних
        //
        removeSceneButton.addEventListener("click", () => {
            let key = sceneName.value;
            const val = localStorage.getItem(key);
            if (val) {
                localStorage.removeItem(key);
                fillSavedSelect();
                // Show the first scene
                if (sceneSelect.options.length > 0) {
                    sceneSelect.dispatchEvent(new Event("change"));
                }
            }

        });

        fillSavedSelect();

    }
 

//#region other listeners

    addHandlers() 
    {
        // Run-Stop button
        document.getElementById("runButton")!.addEventListener("click", () => {
            if (this.timer) 
                this.stop(); 
            else 
                this.run();
        });
        
        // dimension Button
        document.getElementById("dButton")!.addEventListener("click", (e) => {
            if (this.viewMode == ViewMode.Two) {
                // switch to 3d
                this.viewMode = ViewMode.Three;  
                show = show3d;
                clearCanvas2d();
                canvas3d.style.display = "block";
                (e.target as HTMLButtonElement)!.innerHTML = "2d";
            } else {
                // switch to 2d
                this.viewMode = ViewMode.Two;
                show = show2d;
                canvas3d.style.display = "none";
                (e.target as HTMLButtonElement)!.innerHTML = "3d";  
            }
            show(this.space);
        });
            
        // helpButton
        document.getElementById("helpButton")!.addEventListener("click", () => {
            window.open("help.html", "_blank")?.focus();
        });

        
        // Clear Space
        document.getElementById("clearButton")!.addEventListener("click", () => 
        {
            this.space.clear();
            show(this.space);
            this.stop();
            this.space.time = 0;
            this.showTimeAndEnergy();            
        })        

        // z-scale range
        document.getElementById("zScale")!.addEventListener("change", (e) => {
            zScale = +(e.target as HTMLInputElement).value;
            show(this.space);
            document.getElementById("zScaleValue")!.innerHTML = "1:" + zScale; 
        });

        // change visibility             
        document.getElementById("mode")!.addEventListener("change", (e) => {
            let infoParams = document.getElementById("infoParams")!.style;
            let oscilParams = document.getElementById("oscilParams")!.style;
            let receiverParams = document.getElementById("receiverParams")!.style;

            infoParams.display = oscilParams.display = receiverParams.display = "none";

            switch(this.mode) {
                case Mode.Inf:
                    infoParams.display = "inline";
                    break;
                case Mode.Osc:
                    oscilParams.display = "inline";
                    break;
                case Mode.Rec:
                    receiverParams.display = "inline";
                    break;
            }
        });


        // params changed 
        document.getElementById("infoParams")!.addEventListener("keydown", (e: KeyboardEvent) => {

            if (e.key == "Enter") {
                document.getElementById("zScale")!.focus();
                this.stop();
                
                const ps = getParams("infoParams");   // "size: 500, k: 0.49, loss: 0.0"
                
                if (this.space.size != ps.size ) {
                    // new space
                    this.space = new Space(ps.size, ps.k, ps.loss); 
                    this.initCanvases();
                    
                    return;
                }                                            
                if (this.space.k != ps.k || this.space.loss != ps.loss) {
                    // new params
                    this.space.k = ps.k;
                    this.space.loss = ps.loss;
                } else {
                    // just calm
                    this.space.calm();
                } 
                show(this.space);
            }
        });          

        
        // do one step
        document.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key == "s") {
                this.stop();
                this.step();
            }
        });    
        
    }

    step() {
        this.space.step();  
        show(this.space);
        if (this.space.time % 10 == 0) {
            this.showTimeAndEnergy();
        }
    }

    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = 0;
        }
    }

    run() {
        if (this.timer) return;
        this.timer = setInterval(() => { 
            this.step();
        }, 1);
    }

    showTimeAndEnergy() {
        timeElement.innerHTML = 
               `T=${this.space.time} &nbsp;&nbsp; E=${this.space.energy().toFixed(4)}`;
    }

//#endregion otner listeners

//#region mouse listeners
    addMouseHandlers(canvas: HTMLElement) {
        const scale = 2;
        let x0 = 0, y0 = 0, mousedown = false;

        canvas.addEventListener("mousedown", (e) => {
            x0 = e.offsetX;
            y0 = e.offsetY;
            mousedown = true;
        });


        canvas.addEventListener("mousemove", (e) => {
            const c0 = x0 / scale | 0;
            const r0 = y0 / scale | 0;            
            const c = e.offsetX / scale | 0;
            const r = e.offsetY / scale | 0;
            if (mousedown) {
                show(this.space);
                if (this.viewMode == ViewMode.Three) {
                    clearCanvas2d();
                } 
                if (this.mode == Mode.Del) {
                    grayRect2d(c0, r0, c, r);
                } else {
                    grayLine2d(c0, r0, c, r); 
                }
            }

            // show an object under the mouse cursor

            if (this.space.nodes[r][c]) {
                infoElement.innerHTML = `r:${r}, c:${c}, z:${this.space.nodes[r][c].z.toFixed(3)}`;  
                let osc = this.space.getOscillatorAt(r, c);
                if (osc) 
                    infoElement.innerHTML = `r:${osc.r}, c:${osc.c}, Osc: amp=${osc.amp.toFixed(3)} ph=${osc.ph.toFixed(3)}`;
                let rec = this.space.getReceiverAt(r, c);
                if (rec) 
                    infoElement.innerHTML = `r:${rec.r}, c:${rec.c}, Rec: energy${rec.energy.toFixed(6)}`;   
            }

        });


        canvas.addEventListener("mouseup", (e: MouseEvent) => {
            const c0 = x0 / scale | 0;
            const r0 = y0 / scale | 0;
            const c1 = e.offsetX / scale | 0;
            const r1 = e.offsetY / scale | 0;
            mousedown = false;

            switch(this.mode) {
                case Mode.Osc:
                    this.addOscillators(r0, c0, r1, c1); 
                    break;
                case Mode.Sto:
                    this.addBars(r0, c0, r1, c1);
                    break;
                case Mode.Rec:
                    const ps = getParams("receiverParams"); // "loss: 0.5"
                    this.addReceivers(r0, c0, r1, c1, ps.loss);
                    break;
                case Mode.Del:
                    this.space.DeleteInRect(r0, c0, r1, c1);
                    break;
            }

            // show
            show(this.space);
            if (this.viewMode == ViewMode.Three) {
                clearCanvas2d();
            } 
        });
    }

    addOscillators(r0:number, c0:number, r1:number, c1: number) 
    {
        const ps = getParams("oscilParams");    // "amp: 1, q: 0.25, vx: 0"
        // просто точка
        if (c0 == c1 && r0 == r1) {
            let osc = this.mode == Mode.Osc ? 
                    new Oscillator(r0, c0, ps.amp, ps.q, ps.lambda, ps.vx, this.space) : 
                    new Mono(r0, c0, ps.amp, ps.q, ps.lambda, this.space)
            this.space.addOscillator(osc);
            return;
        }
        // цикл по рядках
        if (Math.abs(c1 - c0) < Math.abs(r1 - r0)) {
            if (r1 < r0)  
                [r0, r1, c0, c1] = [r1, r0, c1, c0]; 
            for (let r = r0; r <= r1; r += 2) {
                let c = (r - r0)*(c1 - c0)/(r1 - r0) + c0 | 0;
                let osc = this.mode == Mode.Osc ? 
                    new Oscillator(r, c, ps.amp/2, ps.q, ps.lambda, ps.vx, this.space) : 
                    new Mono(r, c, ps.amp/2, ps.q, ps.lambda, this.space)
                this.space.addOscillator(osc);
            }
        // цикл по стовбцях
        } else {
            if (c1 < c0)  
                [r0, r1, c0, c1] = [r1, r0, c1, c0];             
            for (let c = c0; c <= c1; c += 2) {
                let r = (c - c0) * (r1 - r0) / (c1 - c0) + r0 | 0;
                let osc = this.mode == Mode.Osc ? 
                    new Oscillator(r, c, ps.amp/2, ps.q, ps.lambda, ps.vx, this.space) : 
                    new Mono(r, c, ps.amp/2, ps.q, ps.lambda, this.space)
                this.space.addOscillator(osc);             
            }
        }
    }

    addReceivers(r0:number, c0:number, r1:number, c1: number, loss: number) 
    {
        // просто точка
        if (c0 == c1 && r0 == r1) {
            this.space.addReceiver(new Receiver(r0, c0, loss, this.space));
            return;
        }
        // цикл по рядках
        if (Math.abs(c1 - c0) < Math.abs(r1 - r0)) {
            if (r1 < r0)  
                [r0, r1, c0, c1] = [r1, r0, c1, c0]; 
            for (let r = r0; r <= r1; r += 2) {
                let c = (r - r0) * (c1 - c0) / (r1 - r0) + c0 | 0;
                this.space.addReceiver(new Receiver(r, c, loss, this.space));
            }
        // цикл по стовбцях
        } else {
            if (c1 < c0)  
                [r0, r1, c0, c1] = [r1, r0, c1, c0];             
            for (let c = c0; c <= c1; c += 2) {
                let r = (c - c0) * (r1 - r0) / (c1 - c0) + r0 | 0;
                this.space.addReceiver(new Receiver(r, c, loss, this.space));
            }
        }
    }

    addBars(r0:number, c0:number, r1:number, c1: number) 
    {
        this.space.addBar(new Bar(r0, c0, r1, c1));
    }
//#endregion mouse listeners
}
