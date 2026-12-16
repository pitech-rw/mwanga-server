import { Body, Controller, Get, HttpCode, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import type { AuthenticatedUser } from './auth.types.js';
import { CurrentUser } from './current-user.decorator.js';
import { LoginDto } from './login.dto.js';
import { MeQueryDto } from './me-query.dto.js';
import { Public } from './public.decorator.js';
import { ForgotPasswordDto } from './forgot-password.dto.js';
import { ResetPasswordDto } from './reset-password.dto.js';
import { SignUpDto } from './sign-up.dto.js';
import { UpdateMyProfileDto } from './update-my-profile.dto.js';
import { ConfirmErasureDto } from '../erasure/confirm-erasure.dto.js';
import { CreateErasureRequestDto } from '../erasure/create-erasure-request.dto.js';
import { ErasureRequestService } from '../erasure/erasure-request.service.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly erasureRequests: ErasureRequestService,
  ) {}

  @Public()
  @Post('login')
  @ApiOperation({
    summary: 'Sign in with username or email',
  })
  @ApiOkResponse({ description: 'JWT access token and user profile' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  login(@Body() loginDto: LoginDto): ReturnType<AuthService['login']> {
    return this.authService.login(loginDto);
  }

  @Public()
  @Post('signup')
  @ApiOperation({
    summary: 'Create a rider account and sign in',
    description:
      'Public self-service registration. Always creates User.type=rider with the rider role. Staff accounts are created via POST /users by an administrator.',
  })
  @ApiCreatedResponse({ description: 'JWT access token and user profile (same shape as login)' })
  @ApiBadRequestResponse({ description: 'Validation error or duplicate username/email/phone' })
  signUp(@Body() signUpDto: SignUpDto): ReturnType<AuthService['signUp']> {
    return this.authService.signUp(signUpDto);
  }

  @Public()
  @Post('forgot-password')
  @ApiOperation({ summary: 'Request a password reset email' })
  @ApiOkResponse({ description: 'Generic acknowledgment (does not reveal whether the email exists)' })
  forgotPassword(@Body() dto: ForgotPasswordDto): ReturnType<AuthService['requestPasswordReset']> {
    return this.authService.requestPasswordReset(dto);
  }

  @Public()
  @Post('reset-password')
  @ApiOperation({ summary: 'Set a new password using a reset token from email' })
  @ApiOkResponse({ description: 'Password updated' })
  @ApiBadRequestResponse({ description: 'Invalid or expired reset token' })
  resetPassword(@Body() dto: ResetPasswordDto): ReturnType<AuthService['resetPassword']> {
    return this.authService.resetPassword(dto);
  }

  @Get('me')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Current authenticated user',
    description:
      'Returns a profile filtered by view=persona (default) or view=full. User.type must match Role.name.',
  })
  @ApiQuery({
    name: 'view',
    required: false,
    enum: ['persona', 'full'],
    description: 'persona: type-specific field subset; full: complete safe profile',
  })
  @ApiOkResponse({ description: 'User profile with role and permissions' })
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse({ description: 'User.type does not match Role.name' })
  me(@CurrentUser() user: AuthenticatedUser, @Query() query: MeQueryDto) {
    return this.authService.getProfile(user.sub, query.view ?? 'persona');
  }

  @Patch('me')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Update the signed-in user profile',
    description:
      'Self-service updates for username, contact fields, image URL, and password. Role, type, and active status are not accepted. When `password` is sent, `currentPassword` is required and must verify against the existing hash.',
  })
  @ApiBody({ type: UpdateMyProfileDto })
  @ApiOkResponse({
    description: 'Updated profile (same shape as GET /auth/me?view=full)',
  })
  @ApiUnauthorizedResponse()
  @ApiBadRequestResponse({
    description:
      'Validation error, no fields to update, incorrect current password, or duplicate username/email/phone',
  })
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMyProfileDto,
  ): ReturnType<AuthService['updateMyProfile']> {
    return this.authService.updateMyProfile(user.sub, dto);
  }

  @Post('erasure-request')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Request GDPR-style account erasure',
    description:
      'Admin, office, office_manager, sales_manager, and swapper accounts enter pending_approval until an admin approves. Rider, owner, agent, and viewer accounts confirm with POST /auth/erasure-request/confirm (immediate erasure).',
  })
  @ApiOkResponse({ description: 'Created or updated erasure request' })
  createErasureRequest(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateErasureRequestDto,
  ) {
    return this.erasureRequests.createRequest(user, dto.reason);
  }

  @Post('erasure-request/confirm')
  @HttpCode(204)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Confirm account erasure (rider, owner, agent, viewer)',
    description:
      'Requires password verification. Scrubs PII while retaining swaps and ledger history under the same user id.',
  })
  @ApiOkResponse({ description: 'Account erased; session should be discarded client-side' })
  confirmErasureRequest(@CurrentUser() user: AuthenticatedUser, @Body() dto: ConfirmErasureDto) {
    return this.erasureRequests.confirmSelfService(user, dto.password, {
      acknowledgeBalanceForfeiture: dto.acknowledgeBalanceForfeiture === true,
    });
  }

  @Get('erasure-request')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Latest erasure request for the signed-in user' })
  @ApiOkResponse({ description: 'Latest request or null' })
  async latestErasureRequest(@CurrentUser() user: AuthenticatedUser) {
    const row = await this.erasureRequests.getLatestForUser(user.sub);
    if (!row) {
      return null;
    }
    return row;
  }
}
