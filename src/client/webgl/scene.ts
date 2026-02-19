import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Mesh,
  BoxGeometry,
  SphereGeometry,
  MeshStandardMaterial,
  DirectionalLight,
  AmbientLight,
  Color,
  GridHelper,
  Vector3,
  PointLight,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PLCData } from '../../shared/types.js';

interface SceneData {
  position: number;
  speed: number;
  rawPos: number;
}

export class SceneWebGL {
  private readonly canvas: HTMLCanvasElement;
  private plcData: SceneData = { position: 0, speed: 0, rawPos: 127 };

  private scene!: Scene;
  private camera!: PerspectiveCamera;
  private renderer!: WebGLRenderer;
  private controls!: OrbitControls;

  private mainCube!: Mesh<BoxGeometry, MeshStandardMaterial>;
  private speedSphere!: Mesh<SphereGeometry, MeshStandardMaterial>;
  private ring!: Mesh<BoxGeometry, MeshStandardMaterial>;
  private pointLight!: PointLight;

  // Reusable vectors — never allocate inside render()
  private readonly targetPosition = new Vector3();
  private readonly targetScale = new Vector3(1, 1, 1);

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.init();
  }

  private init(): void {
    this.scene = new Scene();
    this.scene.background = new Color(0x0a0a0a);

    this.camera = new PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(6, 5, 8);

    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.setupLighting();
    this.setupObjects();

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 20;

    window.addEventListener('resize', () => this.onResize());
    console.log('✅ WebGL Scene initialized');
  }

  private setupLighting(): void {
    this.scene.add(new AmbientLight(0xffffff, 0.4));

    const dir = new DirectionalLight(0xffffff, 1.0);
    dir.position.set(10, 10, 5);
    this.scene.add(dir);

    this.pointLight = new PointLight(0x667eea, 2, 100);
    this.pointLight.position.set(0, 5, 0);
    this.scene.add(this.pointLight);
  }

  private setupObjects(): void {
    this.scene.add(new GridHelper(20, 20, 0x667eea, 0x222222));

    this.mainCube = new Mesh(
      new BoxGeometry(1, 1, 1),
      new MeshStandardMaterial({ color: 0x667eea, metalness: 0.7, roughness: 0.3 }),
    );
    this.mainCube.position.y = 0.5;
    this.scene.add(this.mainCube);

    this.speedSphere = new Mesh(
      new SphereGeometry(0.3, 32, 32),
      new MeshStandardMaterial({
        color: 0x764ba2,
        metalness: 0.5,
        roughness: 0.2,
        emissive: 0x764ba2,
        emissiveIntensity: 0.2,
      }),
    );
    this.speedSphere.position.y = 2.5;
    this.scene.add(this.speedSphere);

    this.ring = new Mesh(
      new BoxGeometry(3, 0.1, 0.1),
      new MeshStandardMaterial({ color: 0x667eea, metalness: 0.9, roughness: 0.1 }),
    );
    this.ring.position.y = 0.5;
    this.scene.add(this.ring);
  }

  updateData(data: PLCData): void {
    // Animations depend on pos (DB1001.BYTE2)
    const rawPos = data.pos ?? data.byte2 ?? 127;

    this.plcData = {
      position: data.status !== undefined
        ? (data.status - 127.5) / 25.5
        : data.byte1 !== undefined
          ? (data.byte1 - 127.5) / 25.5
          : 0,
      speed: rawPos / 25.5,
      rawPos,
    };
  }

  render(): void {
    const now = performance.now();
    const { plcData } = this;
    const scalePos = 15;
    const rawPos = plcData.rawPos;

    // Piecewise linear: 0→-15, 127→0, 255→+15
    const cubeX = rawPos <= 127
      ? -scalePos + (rawPos / 127) * scalePos
      : ((rawPos - 127) / 128) * scalePos;

    this.targetPosition.set(cubeX, 0.5, 0);
    this.mainCube.position.lerp(this.targetPosition, 0.1);
    this.mainCube.rotation.y += plcData.speed * 0.01;
    this.mainCube.rotation.x = Math.sin(now * 0.001) * 0.2;

    const speedMagnitude = Math.abs(plcData.speed);
    this.targetScale.setScalar(0.3 + speedMagnitude * 0.1);
    this.speedSphere.scale.lerp(this.targetScale, 0.1);
    this.speedSphere.material.emissiveIntensity = 0.2 + speedMagnitude * 0.05;
    this.speedSphere.position.x = Math.cos(now * 0.002) * 2.5;
    this.speedSphere.position.z = Math.sin(now * 0.002) * 2.5;

    this.ring.rotation.y = now * 0.001;
    this.ring.rotation.x = Math.sin(now * 0.0005) * 0.3;

    this.pointLight.intensity = 2 + speedMagnitude * 0.1;

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  dispose(): void {
    this.mainCube.geometry.dispose();
    this.speedSphere.geometry.dispose();
    this.ring.geometry.dispose();
    this.mainCube.material.dispose();
    this.speedSphere.material.dispose();
    this.ring.material.dispose();
    this.renderer.dispose();
  }
}
